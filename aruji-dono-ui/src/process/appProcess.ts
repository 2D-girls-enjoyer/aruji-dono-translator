import { getCurrentWindow } from "@tauri-apps/api/window";
import cacheDriver from "../drivers/cacheDriver";
import modelDriver from "../drivers/modelDriver";
import downloadDriver, { DownloadError } from "../drivers/dowloadDriver";
import serverDriver, { ServerSpecialMode, ServerStatus, TranslationEntryAttempt, TranslatorModePlaceholderRequest } from "../drivers/serverDriver";
import { appStateStore, closeModal, setAppStateStore, showErrorModal, showLoadingModal } from "../store/appStateStore";
import { removeModelFromStore, serverStore, setServerStore } from "../store/serverStore";
import { produce } from "solid-js/store";
import { addDownloadEntry, removeDownloadEntry } from "../store/downloadStore";
import { toErrorMessage } from "../shared/parsers";
import { MATTE_KUDASAI } from "../shared/messages";
import thirdPartyQoLDriver from "../drivers/thirdPartyQoLDriver";

export interface ModelSpec {
  id: string;
  name: string;
  description: string;
  fileName?: string;
  accuracy?: number;
  vramUsage?: string;
  speed?: number;
  downloadUrl?: string[];
  isCacheOnlyMode?: boolean;
}
export const CACHE_ONLY_ID = "co";

const READY_POLL_INTERVAL_MS = 150;
const READY_TIMEOUT_MS = 10000;
const HEALTH_CHECK_INTERVAL_MS = 5500;

class AppProcess {
  public PRE_CONFIGURED_MODELS: ModelSpec[] = [
    {
      id: "VnQ5Llm",
      name: "vntl-llama3-8b-v2",
      fileName: "vntl-llama3-8b-v2-hf-q5_k_m.gguf",
      description: "This model gives the best translation quality so far, especially for game dialogue and Japanese nuances, but it needs a stronger PC and more RAM, so it may be slower.",
      accuracy: 4,
      vramUsage: "5.4GB",
      speed: 3,
    },
    {
      id: "Hy18b",
      name: "Hy-MT2-1.8B",
      fileName: "Hy-MT2-1.8B-Q8_0.gguf",
      description: "A model that has a fairly decent trasnslation for it's size. The best option if you have a very limited hardware",
      accuracy: 2,
      vramUsage: "2GB",
      speed: 4,
    },
    {
      id: "Lfm350m",
      name: "LFM2-350M-ENJP-MT",
      fileName: "LFM2-350M-ENJP-MT-F32.gguf",
      description: "This translate but not with a great quality. Use it in case any other model can't run at your hardware",
      accuracy: 1,
      vramUsage: "1.5GB",
      speed: 5,
    },
    {
      id: CACHE_ONLY_ID,
      name: "CACHE ONLY",
      description: "Doesn't load any model. Translations are served direclty from the cache. It's way less costful to your PC but you're limited to the translation the cache have",
      isCacheOnlyMode: true,
    }
  ];
  private healthCheckTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private healthCheckSessionId = 0;  

  public async init() {
    setAppStateStore("isColdStarting", true);
    await Promise.all([
      serverDriver.init(),
      cacheDriver.init(),
      downloadDriver.init(),
      thirdPartyQoLDriver.init(),
    ]);
  
    const [serverStatus, cacheList, models, downloadUrls] = await Promise.all([
      serverDriver.getServerStatus(),
      cacheDriver.getAvailables(),
      modelDriver.getAvailables(),
      downloadDriver.getModelDownloadsUrl(),
    ]);

    this.PRE_CONFIGURED_MODELS.forEach(m => {
      m.downloadUrl = downloadUrls[m.id];
    });    
  
    this.applyServerStatus(serverStatus);
    setAppStateStore("isColdStarting", false);
  
    setServerStore({
      availableCaches: cacheList,
      availableModels: models,
      port: serverDriver.port,
    });
  
    this.setupHealthCheckLifecycle();
  }

  public checkModelDownloaded(model: ModelSpec) {
    const isDownloaded = serverStore.availableModels?.some(availableModelFile =>
      availableModelFile === model.fileName
    ) ?? false;
    
    return isDownloaded;
  }

  public async downloadModel(model: ModelSpec) {
    const urls = model.downloadUrl;
  
    if (!urls || urls.length === 0) {
      showErrorModal("No download URL available for this model.", "Download Failed");
      return;
    }
  
    downloadDriver.resetCancelled(model.fileName!);
    addDownloadEntry(model.fileName!, urls[0]);
  
    let lastError: unknown;
  
    try {
      for (let i = 0; i < urls.length; i++) {
        if (downloadDriver.isCancelled(model.fileName!)) {
          return;
        }
  
        if (i > 0) {
          await new Promise((resolve) => setTimeout(resolve, 500));
          if (downloadDriver.isCancelled(model.fileName!)) {
            return;
          }
        }
  
        try {
          await downloadDriver.start(model.fileName!, urls[i]);
          setServerStore('availableModels', prev => [...(prev ?? []), model.fileName!]);
          return;
        } catch (e) { 
          if ((e as DownloadError).isCancelled) {
            return;
          }
  
          if ((e as DownloadError).kind === "network" || (e as DownloadError).kind === "io") {
            showErrorModal(toErrorMessage(e), "Download Failed");
            return;
          }
  
          lastError = e;
        }
      }
  
      showErrorModal(toErrorMessage(lastError), "Download Failed");
    } finally {
      removeDownloadEntry(model.fileName!);
    }
  }

  public async turnOffServer() {
    try {
      showLoadingModal(
        "Shutting server down",
        MATTE_KUDASAI
      );

      try {
        await serverDriver.turnOffServer();
      } catch (e) {
        showErrorModal(toErrorMessage(e), "Failed to turn off server. It may be alredy off");
        return;
      }

      setAppStateStore("isServerOnline", false);

      closeModal();
    } finally {
      this.startHealthCheck();
    }    
  }

  public async initiateServer(
    modelId: string,
    port: string,
    hardware: string | null,
    cache?: string,
    mode: ServerSpecialMode = ServerSpecialMode.DEFAULT_MODE,
    lineSizeThreshold?: number,
  ) {
    this.stopHealthCheck();  
  
    try {
      showLoadingModal("Starting translation server", MATTE_KUDASAI);
  
      try {
        await serverDriver.startServer(port);
      } catch (e) {
        showErrorModal(toErrorMessage(e), "Failed to start server");
        return;
      }
  
      setServerStore("port", port);
  
      try {
        await this.waitForServerReady();
      } catch (e) {
        showErrorModal(toErrorMessage(e), "Could not start the server");
        return;
      }
  
      try {
        await this.loadByMode(mode, modelId, hardware, cache, lineSizeThreshold);
      } catch (e) {
        showErrorModal(toErrorMessage(e), "Failed to load model");
        await serverDriver.turnOffServer();
        return;
      }

      this.applyServerStatus(await serverDriver.getServerStatus());
  
      closeModal();
    } finally {
      this.startHealthCheck();
    }
  }

  public async loadModel(
    modelId: string,
    hardware: string | null,
    cache?: string,
    mode: ServerSpecialMode = ServerSpecialMode.DEFAULT_MODE,
    lineSizeThreshold?: number,
  ) {
    showLoadingModal("Changing server configs", MATTE_KUDASAI);  
  
    try {
      await this.loadByMode(mode, modelId, hardware, cache, lineSizeThreshold);
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Failed to load model");
      return;
    }
  
    this.applyServerStatus(await serverDriver.getServerStatus());
  
    closeModal();
  }

  public async deleteModel(model: ModelSpec) {
    showLoadingModal(
      `Deleting ${model.name}`,
      MATTE_KUDASAI
    );
  
    try {
      await modelDriver.delete(model.fileName!);
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Failed to load model");
      return;
    }
  
    removeModelFromStore(model.fileName!);
  
    closeModal();
  }

  public async getTranslatorModeRecentTranslations(): Promise<TranslationEntryAttempt[] | undefined> {
    try {
      return serverDriver.getTranslatorModeRecentTranslations();
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Failed to get recent translation attempt");
    }
  }

  public async setTranslatorModePlaceholder(translatorModePlaceholder: TranslatorModePlaceholderRequest): Promise<void> {
    if (!translatorModePlaceholder.translationPlaceholder || translatorModePlaceholder.translationPlaceholder === ""){
      showErrorModal(
        "If you wish to set a custom placeholder you must provide the translation at least to show up at the game/VN",
        "A placeholder for translation must be provided"
      );
      return;
    }
    
    try {
      await serverDriver.setTranslatorModePlaceholder(translatorModePlaceholder);
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Failed to get recent translation attempt");
    }
  }

  public async resetTranslatorPlaceholderToDefault() {
    try {
      await serverDriver.clearTranslatorPlaceholder();
      return serverDriver.getTranslatorPlaceholder();
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Failed to reset translation placeholder");
    }
  }

  public async clearTranslatorRecentTranslations() {
    try {
      await serverDriver.clearTranslatorRecentTranslations();
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Failed to clear recent translations");
    }
  }

  public async getTranslatorPlaceholder() {
    try {
      const result = await serverDriver.getTranslatorPlaceholder();
      return result;
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Failed to get recent translation attempt");
    }
  }

  public async getDefaultModeRecentTranslations() {
    try {
      return serverDriver.getDefaultModeRecentTranslations();
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Failed to get recent translation attempts");
    }
  }

  public async getHachimiPath() {
    return thirdPartyQoLDriver.getHachimiPath();
  }

  public async saveHachimiPath(path: string) {
    return thirdPartyQoLDriver.saveHachimiPath(path);
  }
  
  public async cleanHachimi(path: string) {
    showLoadingModal("Clearing Hachimi cache");

    try {
      await thirdPartyQoLDriver.cleanHachimi(path);
      closeModal();
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Failed to clear Hachimi");
    }
  }

  public async getLunaPath() {
    return thirdPartyQoLDriver.getLunaPath();
  }

  public async saveLunaPath(path: string) {
    return thirdPartyQoLDriver.saveLunaPath(path);
  }

  public async cleanLuna(path: string) {
    showLoadingModal("Clearing Luna cache");

    try {
      await thirdPartyQoLDriver.cleanLuna(path);
      closeModal();
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Failed to clear LunaTranslator");
    }
  }

  public async setLineBreaker(threshold: number) {
    showLoadingModal("Setting limit by line");

    try {
      await serverDriver.setLineBreaker(threshold);
      setServerStore(produce((store) =>{  store.lineSizeThreshold = threshold}))
      closeModal();
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Failed to set limit for line breaker");
    }
  }

  // <<<PRIVATE MTHODS>>>   
  private startHealthCheck() {
    if (this.healthCheckTimeoutId) return;
    const sessionId = ++this.healthCheckSessionId;
    this.scheduleHealthCheck(sessionId);
  }

  private stopHealthCheck() {
    this.healthCheckSessionId++;
    if (this.healthCheckTimeoutId) clearTimeout(this.healthCheckTimeoutId);
    this.healthCheckTimeoutId = null;
  }

  private scheduleHealthCheck(sessionId: number) {
    this.healthCheckTimeoutId = setTimeout(() => this.checkHealth(sessionId), HEALTH_CHECK_INTERVAL_MS);
  }

  private async checkHealth(sessionId: number) {
    const status = await serverDriver.getServerStatus();
  
    if (sessionId !== this.healthCheckSessionId) return;
  
    this.applyServerStatus(status);
    this.scheduleHealthCheck(sessionId);
  }

  private setupHealthCheckLifecycle() {
    const appWindow = getCurrentWindow();
    appWindow.onFocusChanged(async ({ payload: isFocused }) => {   
      this.applyServerStatus(await serverDriver.getServerStatus());
         
      isFocused ? this.startHealthCheck() : this.stopHealthCheck();
    });
    this.startHealthCheck();
  }

  private async waitForServerReady(): Promise<void> {
    const deadline = Date.now() + READY_TIMEOUT_MS;
  
    while (Date.now() < deadline) {
      const status = await serverDriver.getServerStatus();
      this.applyServerStatus(status);
  
      if (status) return;
  
      await new Promise((resolve) => setTimeout(resolve, READY_POLL_INTERVAL_MS));
    }
  
    throw new Error("Timed out waiting for server to become ready. Try another port number and/or try run this aplication as Administrator");
  }

  private applyServerStatus(status: ServerStatus | undefined): boolean {
    
    
    const isOnline = status?.status === "OK";

    if (appStateStore.isServerOnline !== isOnline) {
      setAppStateStore("isServerOnline", isOnline);
    }
    
    const newModel = status?.model;

    const newCache = status?.cache
      ?.split(/[/\\]/)
      .filter(Boolean)
      .pop();
    const newSpecialMode = status?.specialMode;
    const lineSizeThreshold = status?.lineSizeThreshold;
  
    const modelChanged = serverStore.model !== newModel;
    const cacheChanged = serverStore.cache !== newCache;
    const speciaModeChanged = serverStore.specialMode !== newSpecialMode;
    const lineSizeThresholdChanged = serverStore.lineSizeThreshold !== lineSizeThreshold;
    console.log(lineSizeThresholdChanged);
    console.log(lineSizeThreshold);
    if (modelChanged || cacheChanged || speciaModeChanged || lineSizeThresholdChanged) {
      setServerStore(
        produce((store) => {
          if (modelChanged) store.model = newModel;
          if (cacheChanged) store.cache = newCache;
          if (speciaModeChanged) store.specialMode = newSpecialMode;
          if (lineSizeThresholdChanged) store.lineSizeThreshold = lineSizeThreshold;
        })
      );
    }

    console.log(serverStore.lineSizeThreshold);
    
     
    return isOnline;
  }

  private async loadByMode(
    mode: ServerSpecialMode,
    modelId: string,
    hardware: string | null,
    cache?: string,
    lineSizeThreshold?: number,
  ) {
    switch (mode) {
      case ServerSpecialMode.CACHE_ONLY_MODE:
        return serverDriver.loadCacheOnlyMode({
          cacheName: cache,
          cachePath: cacheDriver.cachePath,
          lineSizeThreshold
        });
  
      case ServerSpecialMode.TRANSLATOR_MODE:
        return serverDriver.loadTranslatorMode({
          cacheName: cache,
          cachePath: cacheDriver.cachePath,
        });
  
      case ServerSpecialMode.DEFAULT_MODE:
      default:
        return serverDriver.loadModel({
          balance: hardware!,
          preConfig: modelId,
          cacheName: cache,
          cachePath: cache ? cacheDriver.cachePath : undefined,
          lineSizeThreshold
        });
    }
  }
}


export default new AppProcess();