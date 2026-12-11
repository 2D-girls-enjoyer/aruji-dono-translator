import { Component, onMount } from "solid-js";
import LatestTranslatorAttempts from "./LatestTranslatorAttempts";
import PlaceholderPanel from "./PlaceholderPanel";
import CacheEditor from "../../../../../components/commom/cache-editor/CacheEditor";
import appProcess from "../../../../../process/appProcess";

interface TranslatorStudioComponent {
  cacheName: string,
}

const TranslatorStudio: Component<TranslatorStudioComponent> = (props) => {
  onMount(() => {
    void appProcess.getTranslatorPlaceholder();
  });

  return (
    <div class="flex flex-col gap-5 p-4 w-full">
      <LatestTranslatorAttempts />
      <PlaceholderPanel />

      <div
        class="
          flex 
          flex-col 
          gap-5
          p-3
          rounded-lg
          border
          border-solid
          border-[var(--gold-line)]
          bg-[var(--bg-panel)]
          text-[var(--text-hint)]"
      >
        <span class="text-[1.05rem] text-[var(--text)]">Live cache editor</span>
        <CacheEditor live={true} cacheName={props.cacheName} sortOrder="desc" />
      </div>
    </div>
  );
};
export default TranslatorStudio;