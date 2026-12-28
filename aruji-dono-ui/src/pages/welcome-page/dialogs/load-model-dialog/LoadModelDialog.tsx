import { Component, For, Show, createSignal } from "solid-js";
import ModelCard from "./ModelCard";
import StepLabel from "./StepLabel";
import ToggleButton from "./ToggleButton";
import ActionBar from "./ActionBar";
import HardwareCard, { HardwareMode } from "./HardwareCard";
import appProcess, { CACHE_ONLY_ID, ModelSpec } from "../../../../process/appProcess";
import SectionDivider from "../../../../components/commom/SectionDivider";
import CacheManagement from "../../../../components/cache-management/CacheManagement";
import Dialog from "../../../../components/commom/Dialog";
import serverDriver, { ServerSpecialMode } from "../../../../drivers/serverDriver";
import PortField, { isValidPort } from "../../../../components/commom/Portfield";
import LineBreakField from "./LineBreakField";
import { isValidLineLength } from "../commom/lineLenght";

export type LoadModelType = "start" | "config"

export interface LoadModelDialogProps {
  models: ModelSpec[];
  loadModelType: LoadModelType;
  onStartServer: (
    modelId: string,
    port: string,
    hardware: string | null,
    cache?: string,
    mode?: ServerSpecialMode,
    lineLength?: number,
  ) => void;
}

const LoadModelDialog: Component<LoadModelDialogProps> = (props) => {
  const [selectedModel, setSelectedModel] = createSignal<string | null>(null);
  const [selectedHardware, setSelectedHardware] = createSignal<HardwareMode | null>(null);
  const [useCache, setUseCache] = createSignal<boolean | null>(null);
  const [selectedCache, setSelectedCache] = createSignal<string | null>(null);
  const [port, setPort] = createSignal("");
  const [lineLength, setLineLength] = createSignal("");

  const effectiveUseCache = () => (isCacheOnly() ? true : useCache());
  const isCacheOnly = () => selectedModel() === CACHE_ONLY_ID;

  const serverMode = (): ServerSpecialMode => {
    switch (selectedModel()) {
      case CACHE_ONLY_ID:
        return ServerSpecialMode.CACHE_ONLY_MODE;
      default:
        return ServerSpecialMode.DEFAULT_MODE;
    }
  };

  const cacheOk = () =>
    isCacheOnly()
      ? selectedCache() !== null
      : useCache() !== null && (useCache() === false || selectedCache() !== null);
  
  const isPortValid = () => isValidPort(port());
  

  const canConfirm = () => {
    if (!isValidLineLength(lineLength())) return false;

    switch (props.loadModelType) {
      case "config":
        return selectedModel() !== null && cacheOk() && selectedHardware() !== null;
      case "start":
        return (
          selectedModel() !== null &&
          cacheOk() &&
          (isCacheOnly() || selectedHardware() !== null) &&
          isPortValid()
        );
    }
  };
    
  const handleConfirm = () => {
    if (!canConfirm()) return;
    props.onStartServer(
      selectedModel()!,
      port(),
      selectedHardware(),
      selectedCache()!,
      serverMode(),
      lineLength() ? Number(lineLength()) : undefined,
    );
  };
 
  return (
    <Dialog
      title="Configure the translation server"
      description={props.loadModelType === "start" 
        ? "Select all configurations"
        : "Choose what to change"
      }
    >
      <Show when={props.loadModelType === "start"}>
        <SectionDivider />
        <div>
          <StepLabel number={1} label="Choose server port number" />
          <PortField value={port} onChange={setPort} lastPort={serverDriver.port} />
        </div>
      </Show>

      <SectionDivider />
        <div>
          <StepLabel 
            number={props.loadModelType === "start" ? 2 : undefined} 
            label={props.loadModelType === "start" ? "Choose the model" : "Change the model"}
          />
          <div class="
            flex 
            flex-wrap
            justify-center 
            items-stretch 
            gap-x-1.5 
            gap-y-8"
          >
            <For each={props.models}>
              {(model) => (
                <div class="flex grow-0 shrink-0 basis-[calc((100%-0.75rem)/3)]">
                  <ModelCard
                    model={model}
                    isDownloaded={() => appProcess.checkModelDownloaded(model)}
                    selected={selectedModel() === model.id}
                    onSelect={() => setSelectedModel(model.id)}
                  />
                </div>
              )}
            </For>
          </div>
        </div>
      <Show when={!isCacheOnly()}>
        <SectionDivider />
          <div>
            <StepLabel 
              number={props.loadModelType === "start" ? 3 : undefined}
              label={props.loadModelType === "start"
                ? "Where to load the model" 
                : "Change where to load the model"
              }
            />
            <div class="
              flex 
              flex-wrap
              justify-center 
              items-stretch 
              gap-x-1.5 
              gap-y-8"
            >
              <div class="flex grow-0 shrink-0 basis-[calc((100%-0.75rem)/3)]">
                <HardwareCard 
                  mode={HardwareMode.AUTO} 
                  onSelect={() => {setSelectedHardware(HardwareMode.AUTO)}} 
                  selected={selectedHardware() === HardwareMode.AUTO}
                />
              </div>
              <div class="flex grow-0 shrink-0 basis-[calc((100%-0.75rem)/3)]">
                <HardwareCard 
                  mode={HardwareMode.GPU} 
                  onSelect={() => {setSelectedHardware(HardwareMode.GPU)}} 
                  selected={selectedHardware() === HardwareMode.GPU}
                />
              </div>
              <div class="flex grow-0 shrink-0 basis-[calc((100%-0.75rem)/3)]">
                <HardwareCard 
                  mode={HardwareMode.CPU} 
                  onSelect={() => {setSelectedHardware(HardwareMode.CPU)}} 
                  selected={selectedHardware() === HardwareMode.CPU}
                />
              </div> 
            </div>                    
          </div>
        <SectionDivider />
      </Show>
      <div>
        <StepLabel number={props.loadModelType === "start"
            ? (isCacheOnly() ? 3 : 4 )
            : undefined
          }
          label={props.loadModelType === "start"
            ? "Use cache?" 
            : "Change cache usage"
          }
        />
        <div class="flex gap-6 max-w-[25rem] h-[2.5rem]">
          <ToggleButton
            label="Yes, use cache"
            variant="yes"
            selected={useCache() === true}
            onSelect={() => setUseCache(true)}
          />
          <Show when={!isCacheOnly()}>
            <ToggleButton
              label="No cache"
              variant="no"
              selected={useCache() === false}
              onSelect={() => { setUseCache(false); setSelectedCache(null); }}
            />
          </Show>
        </div>
        <Show when={useCache() === false && !isCacheOnly()}>
          <p class="
            text-[0.67rem] 
            font-400 
            text-[#a05050] 
            mt-2 
            pl-1
            tracking-wide"
          >
            Disabling cache will increase latency and GPU usage.
          </p>
        </Show>
        <Show when={useCache() === true}>
          <div class="h-[26rem] w-full justify-center">
            <Show when={effectiveUseCache() === true}>
              <CacheManagement 
                textSize="0.85rem"
                iconsSize="1rem"
                handleSelectedChange={(cache) => setSelectedCache(cache || null)}
              />
            </Show>
          </div>
        </Show>
      </div>

      <div>
        <SectionDivider />
        <div>
          <StepLabel
            number={props.loadModelType === "start"
              ? (isCacheOnly() ? 4 : 5)
              : undefined
            }
            label={props.loadModelType === "start"
              ? "Break long lines (optional)"
              : "Change line breaking (optional)"
            }
          />
          <LineBreakField value={lineLength} setValue={setLineLength} />
        </div>
      </div>

      <SectionDivider />
      
      <ActionBar loadModelType={props.loadModelType} canConfirm={canConfirm()} onConfirm={handleConfirm} />
    </Dialog>
  );
};
 
export default LoadModelDialog;