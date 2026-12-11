import { Component, createMemo, createSignal, Show } from "solid-js";
import Dialog from "../../../../components/commom/Dialog";
import CacheExportSelect from "./CacheExportSelect";
import { open } from "@tauri-apps/plugin-dialog";
import { compressionStore, removeArchiveEntry } from "../../../../store/compressDecompressStore";
import exportImportProcess from "../../../../process/exportImportProcess";
import ExportImportProgress from "../commom/ExportImportProgress";

type Stage = "select" | "exporting";

const ExportDialog: Component = () => {
  const [selectedCaches, setSelectedCaches] = createSignal<string[]>([]);
  const [destination, setDestination] = createSignal("");
  const [pickerOpen, setPickerOpen] = createSignal(false);

  const stage = createMemo<Stage>(() => {
    const hasCompressActivity =
      compressionStore.compressing ||
      compressionStore.archives.some((a) => a.operation === "compress");

    return hasCompressActivity ? "exporting" : "select";
  });

  async function handleExportClick() {
    if (pickerOpen()) return;
    setPickerOpen(true);
  
    try {
      const picked = await open({
        directory: true,
        multiple: false,
        title: "Choose export destination",
      });
  
      if (!picked || Array.isArray(picked)) return;
  
      setDestination(picked);
      await exportImportProcess.exportCache(selectedCaches(), picked);
      setSelectedCaches([]);
    } finally {
      setPickerOpen(false);
    }
  }

  async function handleCancel() {
    await exportImportProcess.cancelCompression();

    compressionStore.archives
      .filter((a) => a.operation === "compress")
      .forEach((a) => removeArchiveEntry(a.archiveName, "compress"));
  }

  return (
    <Dialog title="Export Cache">
      <Show when={stage() === "select"}>
        <CacheExportSelect
          textSize="0.85rem"
          iconsSize="1.1rem"
          selected={selectedCaches}
          setSelected={setSelectedCaches}
          onExport={handleExportClick}
        />
      </Show>

      <Show when={stage() === "exporting"}>
        <ExportImportProgress
          textSize="0.85rem"
          operation="compress"
          destination={destination()}
          onCancel={handleCancel}
        />
      </Show>
    </Dialog>
  );
};

export default ExportDialog;