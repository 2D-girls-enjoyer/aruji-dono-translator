import { Component, createMemo, createSignal, Show } from "solid-js";
import { open } from "@tauri-apps/plugin-dialog";
import Dialog from "../../../../components/commom/Dialog";
import SimpleButton from "../../../../components/commom/SimpleButton";
import exportImportProcess from "../../../../process/exportImportProcess";
import { compressionStore, removeArchiveEntry } from "../../../../store/compressDecompressStore";
import { showErrorModal } from "../../../../store/appStateStore";
import { toErrorMessage } from "../../../../shared/parsers";
import ExportImportProgress from "../commom/ExportImportProgress";
import ImportAddButton from "./ImportAddButton";
import ImportArchiveList from "./ImportArchiveList";

type Stage = "select" | "importing";

const TEXT_SIZE = "0.85rem";
const ARCHIVE_SUFFIX = ".tar.zst";

function parentDir(path: string): string {
  const idx = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
  return idx === -1 ? path : path.slice(0, idx);
}

function describeSource(paths: string[]): string {
  const dirs = new Set(paths.map(parentDir));
  if (dirs.size === 0) return "";
  return dirs.size === 1 ? [...dirs][0] : "multiple folders";
}

const ImportDialog: Component = () => {
  const [paths, setPaths] = createSignal<string[]>([]);
  const [source, setSource] = createSignal("");
  const [pickerOpen, setPickerOpen] = createSignal(false);

  const stage = createMemo<Stage>(() => {
    const hasDecompressActivity =
      compressionStore.decompressing ||
      compressionStore.archives.some((a) => a.operation === "decompress");

    return hasDecompressActivity ? "importing" : "select";
  });

  async function handleAdd() {
    if (pickerOpen()) return;
    setPickerOpen(true);

    try {
      const picked = await open({
        multiple: true,
        directory: false,
        title: "Choose cache archives",
        filters: [{ name: "Cache archive (.tar.zst)", extensions: ["zst"] }],
      });
      if (!picked) return;

      const valid = picked.filter((p) => p.toLowerCase().endsWith(ARCHIVE_SUFFIX));
      if (valid.length < picked.length) {
        showErrorModal("Only .tar.zst files can be imported.", "Invalid file");
      }
      setPaths((prev) => [...new Set([...prev, ...valid])]);
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Error while selecting files");
    } finally {
      setPickerOpen(false);
    }
  }

  function handleDelete(path: string) {
    setPaths((prev) => prev.filter((p) => p !== path));
  }

  async function handleImport() {
    const archives = paths();
    if (archives.length === 0) return;

    setSource(describeSource(archives));
    await exportImportProcess.importCache(archives);
    setPaths([]);
  }

  async function handleCancel() {
    if (compressionStore.decompressing) {
      await exportImportProcess.cancelDecompression();
    }

    compressionStore.archives
      .filter((a) => a.operation === "decompress")
      .forEach((a) => removeArchiveEntry(a.archiveName, "decompress"));
  }

  return (
    <Dialog title="Import Cache">
      <Show when={stage() === "select"}>
        <div class="w-full max-w-3xl mx-auto px-6 py-8 flex flex-col gap-4 h-full min-h-0">
          <ImportAddButton textSize={TEXT_SIZE} onClick={handleAdd} />

          <ImportArchiveList paths={paths()} textSize={TEXT_SIZE} onDelete={handleDelete} />

          <div class="w-32 h-[2.5rem] shrink-0 font-yusei">
            <SimpleButton
              onClick={handleImport}
              disabled={paths().length === 0}
              borderColor="var(--gold-line)"
              cursor={paths().length === 0 ? "not-allowed" : "pointer"}
              color="transparent"
              textColor={paths().length === 0 ? "var(--text-hint)" : "var(--gold)"}
              textSize={TEXT_SIZE}
            >
              <span class="font-yusei">Import</span>
            </SimpleButton>
          </div>
        </div>
      </Show>

      <Show when={stage() === "importing"}>
        <ExportImportProgress
          textSize={TEXT_SIZE}
          operation="decompress"
          destination={source()}
          onCancel={handleCancel}
        />
      </Show>
    </Dialog>
  );
};

export default ImportDialog;