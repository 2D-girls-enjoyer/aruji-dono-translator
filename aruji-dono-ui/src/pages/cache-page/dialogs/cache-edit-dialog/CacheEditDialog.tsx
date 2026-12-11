import { Component, createSignal, Show } from "solid-js";
import CacheEditor from "../../../../components/commom/cache-editor/CacheEditor";
import cacheProcess from "../../../../process/cacheProcess";
import CacheManagement from "../../../../components/cache-management/CacheManagement";
import Dialog from "../../../../components/commom/Dialog";

export type CacheEditType = "selecting" | "editing"

export interface CacheEditDialogProps {}

const CacheEditDialog: Component<CacheEditDialogProps> = () => {
  const [cacheEditType, setCacheEditType] = createSignal<CacheEditType>("selecting");
  const [selectedCache, setSelectedCache] = createSignal<string | null>(null);

  const handleSelect = async (cache?: string) => {
    if (!cache) return;

    await cacheProcess.connect(cache);
    setSelectedCache(cache);
    setCacheEditType("editing");
  };

  const handleBack = async () => {
    setCacheEditType("selecting");
  }

  return (
    <Dialog
      title={cacheEditType() === "selecting" ? "Select cache to edit" : `${selectedCache()}`} 
      onBack={cacheEditType() === "editing" ? handleBack : undefined}
    >
      <Show when={cacheEditType() === "selecting"}>
        <div class="h-[28rem] w-full justify-center">
          <CacheManagement textSize="0.85rem" iconsSize="1rem" handleSelectedChange={(cache) => handleSelect(cache)} />
        </div>
      </Show>
      <Show when={cacheEditType() === "editing" && selectedCache()}>
        <div class="w-full">
          <CacheEditor cacheName={selectedCache()!} />
        </div>
      </Show>
    </Dialog>
  )
}

export default CacheEditDialog;