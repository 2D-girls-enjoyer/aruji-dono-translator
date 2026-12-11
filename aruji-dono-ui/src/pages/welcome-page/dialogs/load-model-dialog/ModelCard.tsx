import { Component, Show, createSignal } from "solid-js";
import MetricRow from "./MetricRow";
import appProcess, { ModelSpec } from "../../../../process/appProcess";
import { downloadStore } from "../../../../store/downloadStore";
import IndicatorDot from "../../../../components/commom/IndicatorDot";
import SimpleButton from "../../../../components/commom/SimpleButton";

interface ModelCardProps {
  model: ModelSpec;
  selected: boolean;
  isDownloaded: () => boolean;
  onSelect: () => void;
}

const ModelCard: Component<ModelCardProps> = (props) => {
  const [hovered, setHovered] = createSignal(false);
  const [isDeleting] = createSignal(false);
  const isCacheOnly = () => props.model.isCacheOnlyMode === true;
  const available = () => isCacheOnly() || props.isDownloaded();

  const borderColor = () => {
    if (props.selected) return "var(--gold)";
    if (hovered()) return "var(--gold-dim)";
    return "var(--gold-line)";
  };

  const bgColor = () => {
    if (props.selected) return "var(--gold-glow)";
    if (hovered()) return "var(--bg-hover)";
    return "var(--bg-card)";
  };

  const isDownloading = () =>
    downloadStore.downloads.some((d) => d.fileName === props.model.fileName);

  return (
    <div class="flex flex-col gap-1.5">
      <button
        onClick={props.onSelect}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        disabled={!available()}
        class="
        font-yusei
        relative 
        flex 
        flex-col 
        gap-2.5 
        px-2.5 
        py-3 
        rounded-xl 
        cursor-pointer
        text-left 
        outline-none 
        flex-1 
        min-w-0"
        style={{
          cursor: available() ? "pointer" : "not-allowed",
          border: `1.5px solid ${borderColor()}`,
          background: bgColor(),
          transition: "all 0.18s ease",
          "box-shadow": props.selected
            ? "0 0 18px rgba(201,168,76,0.12), inset 0 0 0 1px rgba(201,168,76,0.08)"
            : "none",
        }}
      >
        <Show when={props.selected}>
          <div class="absolute top-[0.5rem] right-[0.5rem]">
            <IndicatorDot diameter="0.5rem" />
          </div>
        </Show>

        <span
          class={`
            text-[0.9rem]
            leading-[1.35] 
            transition-colors 
            duration-[180ms]
            pr-[14px] 
            tracking-[-0.01em]
            font-900
            ${props.selected
              ? "font-800 text-[var(--gold)]"
              : "font-200 text-[var(--text)]"}`}
        >
          {props.model.name}
        </span>

        <Show when={!isCacheOnly()}>
          <div class="flex flex-col gap-2">
            <MetricRow label="Accuracy" starRatingValue={props.model.accuracy} />
            <MetricRow label="Speed" starRatingValue={props.model.speed} />
            <MetricRow label="VRAM/RAM" textValue={props.model.vramUsage} />
          </div>
        </Show>

        <span class="
          text-[0.7rem] 
          font-light 
          text-[var(--text-hint)] 
          leading-tight 
          mt-3.5
          tracking-wider">
          {props.model.description}
        </span>
      </button>

      <div class="w-full h-[1.8rem]">
        <Show when={!isCacheOnly()}>
          <Show
            when={props.isDownloaded()}
            fallback={
              <SimpleButton
                onClick={() => !isDownloading() && appProcess.downloadModel(props.model)}
                borderColor="var(--gold-dim)"
                color="var(--gold-glow)"
                disabled={isDownloading()}
                cursor={isDownloading() ? "not-allowed" : "pointer"}
              >
                <div class="flex gap-1 p-2 items-center">
                  <span
                    class={`
                    ${isDownloading() ? "i-ph-spinner-bold animate-spin" : "i-ph-download-simple-bold"}
                    w-5
                    h-5`}
                  ></span>
                  <span class="font-yusei tracking-widest text-[0.75rem] leading-none">
                    {isDownloading() ? "Downloading..." : "Download"}
                  </span>
                </div>
              </SimpleButton>
            }
          >
            <SimpleButton
              onClick={() => !isDeleting() && appProcess.deleteModel(props.model)}
              borderColor="var(--bg-red-danger)"
              color="var(--bg-red-danger)"
              disabled={isDeleting()}
              cursor={isDeleting() ? "not-allowed" : "pointer"}
            >
              <div class="flex gap-1 p-2 items-center">
                <span
                  class={`
                  ${isDeleting() ? "i-ph-spinner-bold animate-spin" : "i-ph-trash-bold"}
                  w-5
                  h-5`}
                ></span>
                <span class="font-yusei tracking-widest text-[0.75rem] leading-none">
                  {isDeleting() ? "Deleting..." : "Delete"}
                </span>
              </div>
            </SimpleButton>
          </Show>
        </Show>
      </div>
    </div>
  );
};

export default ModelCard;