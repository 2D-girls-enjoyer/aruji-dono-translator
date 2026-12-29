import { createMemo, createSignal, Show, type Component } from "solid-js";
import { appStateStore } from "../../store/appStateStore";
import LoadModelDialog, { LoadModelType } from "./dialogs/load-model-dialog/LoadModelDialog";
import appProcess from "../../process/appProcess";
import { serverStore } from "../../store/serverStore";
import Headerbar from "../../components/commom/Headerbar";
import ServerRunninDialog from "./dialogs/server-status-dialog/ServerRunningDialog";
import { ServerSpecialMode } from "../../drivers/serverDriver";

const WelcomePage: Component = () => {
  const [showLoadModelDialog, setShowLoadModelDialog] = createSignal<boolean>(false);

  const loadModelType = createMemo<LoadModelType>(() =>
    appStateStore.isServerOnline ? "config" : "start"
  );

  const handleStartServer = async (
    modelId: string,
    port: string,
    hardware: string | null,
    cache?: string,
    mode: ServerSpecialMode = ServerSpecialMode.DEFAULT_MODE,
    lineLength?: number,
  ) => {
    if (loadModelType() === "start") {
      await appProcess.initiateServer(modelId, port, hardware, cache, mode, lineLength);
    } else {
      await appProcess.loadModel(modelId, hardware, cache, mode, lineLength);
    }
    
    setShowLoadModelDialog(false);
  };

  const handleTurnOffServer = async () => {
    await appProcess.turnOffServer();
  }

  const handleConfigBtnClick = async () => {
    setShowLoadModelDialog(!showLoadModelDialog());
  }

  const handleSetLineLength = async (value: number) => {
    await appProcess.setLineBreaker(value);
  }

  const handTurnOffLineLenght = async () => {
    await appProcess.setLineBreaker(0);
  }

  const pickByServerModeName = (serverMode?: ServerSpecialMode) => {
    switch (serverMode) {
      case ServerSpecialMode.CACHE_ONLY_MODE:
        return "CACHE ONLY";
      case ServerSpecialMode.TRANSLATOR_MODE:
        return "TRANSLATOR STUDIO MODE";
    }
  };

  const currentModel = createMemo(() => {
    if (serverStore.specialMode === ServerSpecialMode.DEFAULT_MODE) {
      const completeFileName = serverStore.model + ".gguf";
  
      return appProcess.PRE_CONFIGURED_MODELS
        .find(pcm => pcm.fileName === completeFileName)?.name;
    }
  
    return pickByServerModeName(serverStore.specialMode);
  });

  return (
    <>
      <Headerbar title="Translator Launcher/Manager" />
      <div class="
        flex-1 
        overflow-y-auto 
        p-5 
        items-center 
        flex 
        flex-col 
        gap-4 
        bg-(--bg)"
      >
        <ServerRunninDialog
          currentPort={serverStore.port || ""}
          currentModel={currentModel() || ""} 
          isServerOnline={appStateStore.isServerOnline} 
          currentCache={serverStore.cache || ""}
          onConfigBtnClick={handleConfigBtnClick}
          onTurnOffBtnClick={handleTurnOffServer}
          onSetLineLength={handleSetLineLength}
          onTurnOffLineLength={handTurnOffLineLenght}
          currentLineBreakSize={serverStore.lineSizeThreshold}
        />
        <Show when={!appStateStore.isServerOnline || showLoadModelDialog()}>
          <LoadModelDialog
            models={appProcess.PRE_CONFIGURED_MODELS}
            loadModelType={loadModelType()}
            onStartServer={handleStartServer}
          />
        </Show>
      </div>
    </>
  )
};

export default WelcomePage;