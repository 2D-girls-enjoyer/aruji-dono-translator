import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { produce } from "solid-js/store";
import { downloadStore, resetDownloadEntryProgress, setDownloadStore } from "../store/downloadStore";
import { load } from "@tauri-apps/plugin-store";

interface DownloadError extends Error {
  fileName?: string;
  isServerInternal: boolean;
  isCancelled: boolean;
  kind?: DownloadErrorKind;
}

interface DownloadProgressPayload {
  file_name: string;
  downloaded: number;
  total: number;
  percent: number;
}

interface DownloadFinishedPayload {
  file_name: string;
  cancelled: boolean;
  error: DownloadErrorInfo | null;
}

type DownloadErrorKind = "network" | "bad_status" | "io";

interface DownloadErrorInfo {
  kind: DownloadErrorKind;
  status: number | null;
  detail: string;
}

interface PendingDownload {
  resolve: () => void;
  reject: (error: DownloadError) => void;
}

type ModelDownloadConfig = Record<string, string[]>;

const MODEL_CONFIG_URL =
  "https://gist.githubusercontent.com/2D-girls-enjoyer/7deeb1107b82502554c17159fa924cf9/raw/d199d8cda4ec318024619baa75f42e36ea6a31f2/models-downloads.json";

const REMOTE_FETCH_TIMEOUT_MS = 7000;
const DEFAULT_MODEL_CONFIG: ModelDownloadConfig = {
  VnQ5Llm: [
    "https://huggingface.co/lmg-anon/vntl-llama3-8b-v2-gguf/resolve/main/vntl-llama3-8b-v2-hf-q5_k_m.gguf",
  ],
  ShisaQwen3: [
    "https://huggingface.co/mradermacher/shisa-v2.1-qwen3-8b-GGUF/resolve/main/shisa-v2.1-qwen3-8b.Q3_K_M.gguf",
  ],
  Hy18b: [
    "https://huggingface.co/tencent/Hy-MT2-1.8B-GGUF/resolve/main/Hy-MT2-1.8B-Q8_0.gguf",
  ],
  Lfm350m: [
    "https://huggingface.co/LiquidAI/LFM2-350M-ENJP-MT-GGUF/resolve/main/LFM2-350M-ENJP-MT-F32.gguf",
  ],
};

function createDownloadError(
  message: string,
  isServerInternal: boolean,
  isCancelled: boolean,
  fileName?: string,
  kind?: DownloadErrorKind,
): DownloadError {
  const error = new Error(message) as DownloadError;
  error.isServerInternal = isServerInternal;
  error.isCancelled = isCancelled;
  error.fileName = fileName;
  error.kind = kind;

  return error;
}

function describeError({ kind, status }: DownloadErrorInfo): string {
  switch (kind) {
    case "network":
      return "Could not reach the server. Check your internet connection.";
    case "bad_status":
      if (status === 404) return "Model file not found on the server.";
      if (status === 401 || status === 403) return "You're not authorized to download this file.";
      return `Server returned an unexpected status (${status}).`;
    case "io":
      return "Failed to write the file to disk. Check available storage and permissions.";
    default:
      return "Download failed for an unknown reason.";
  }
}

class DownloadDriver {
  private initialized = false;

  private readonly activeFileNames = new Set<string>();
  private readonly activeUrls = new Set<string>();
  private readonly pending = new Map<string, PendingDownload>();
  private cancelledSessions = new Set<string>();

  public readonly store = downloadStore;

  public async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    await Promise.all([
      listen<DownloadProgressPayload>("download-progress", (e) => this.handleProgress(e.payload)),
      listen<DownloadFinishedPayload>("download-finished", (e) => this.handleFinished(e.payload)),
    ]);
  }

  public async getModelDownloadsUrl(): Promise<ModelDownloadConfig> {
    try {
      const remoteConfig = await this.fetchRemoteConfig();      
      await this.saveLocalConfig(remoteConfig);
      return remoteConfig;
    } catch (error) {
      return await this.getLocalConfig();
    }
  }
  
  public resetCancelled(fileName: string): void {
    this.cancelledSessions.delete(fileName);
  }

  public isCancelled(fileName: string): boolean {
    return this.cancelledSessions.has(fileName);
  }

  public async start(fileName: string, url: string): Promise<void> {    
    if (this.isDownloading(fileName)) {
      throw createDownloadError(`"${fileName}" is already downloading`, false, false, fileName);
    }
    if (this.isUrlDownloading(url)) {
      throw createDownloadError("This URL is already being downloaded", false, false, fileName);
    }

    this.activeFileNames.add(fileName);
    this.activeUrls.add(url);
    resetDownloadEntryProgress(fileName, url);

    try {
      await new Promise<void>((resolve, reject) => {
        this.pending.set(fileName, { resolve, reject });
        invoke("download_model", { url, fileName }).catch(() => {});
      });
    } finally {
      this.activeFileNames.delete(fileName);
      this.activeUrls.delete(url);
    }
  }

  public async cancel(fileName: string): Promise<void> { 
    this.cancelledSessions.add(fileName);    
    try {
      await invoke("cancel_download", { fileName });
    } catch {
      throw createDownloadError(`Failed to cancel "${fileName}"`, true, false, fileName);
    }
  }


  private isDownloading(fileName: string): boolean {
    return this.activeFileNames.has(fileName);
  }

  private isUrlDownloading(url: string): boolean {
    return this.activeUrls.has(url);
  }

  private handleProgress({ file_name, downloaded, total, percent }: DownloadProgressPayload): void {
    setDownloadStore(
      produce((s) => {
        const entry = s.downloads.find((d) => d.fileName === file_name);
        if (!entry) return;
        entry.downloaded = downloaded;
        entry.total = total;
        entry.percent = percent;
      })
    );
  }

  private handleFinished({ file_name, cancelled, error }: DownloadFinishedPayload): void {
    const waiter = this.pending.get(file_name);
    this.pending.delete(file_name);
  
    if (!waiter) return;
  
    if (cancelled) {
      waiter.reject(createDownloadError("Download cancelled", false, true, file_name));
    } else if (error) {
      waiter.reject(createDownloadError(describeError(error), true, false, file_name, error.kind));
    } else {
      waiter.resolve();
    }
  }

  

  
  
  private async fetchRemoteConfig(): Promise<ModelDownloadConfig> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REMOTE_FETCH_TIMEOUT_MS);
  
    try {
      const response = await fetch(MODEL_CONFIG_URL, { signal: controller.signal });
  
      if (!response.ok) {
        throw new Error(`Remote config fetch failed with status ${response.status}`);
      }
  
      return (await response.json()) as ModelDownloadConfig;
    } finally {
      clearTimeout(timeoutId);
    }
  }
  
  private async getStore() {
    const configPath = await invoke<string>("get_models_downloads_path");
    const store = await load(configPath, {
      autoSave: false, defaults: {} 
    });
    try {
      await store.reload();
    } catch {
      
    }

    return store
  }
  
  private async getLocalConfig(): Promise<ModelDownloadConfig> {
    const store = await this.getStore();
    const entries = await store.entries<string[]>();
    
    if (entries.length === 0) {
      return DEFAULT_MODEL_CONFIG;
    }
  
    return Object.fromEntries(entries);
  }
  
  private async saveLocalConfig(config: ModelDownloadConfig): Promise<void> {
    const store = await this.getStore();
  
    await Promise.all(
      Object.entries(config).map(([modelName, urls]) => store.set(modelName, urls)),
    );
  
    await store.save();
  }
}

export default new DownloadDriver();
export type { DownloadError };