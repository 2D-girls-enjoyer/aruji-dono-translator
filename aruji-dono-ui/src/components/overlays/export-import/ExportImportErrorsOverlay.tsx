import { For, Show, type Component } from "solid-js";
import { ArchiveOperation, clearAllArchiveErrors, compressionStore } from "../../../store/compressDecompressStore";
import SimpleButton from "../../commom/SimpleButton";

const operationLabel: Record<ArchiveOperation, string> = {
  compress: "export",
  decompress: "import",
};

const ExportImportErrorsOverlay: Component = () => {
  return (
    <Show when={compressionStore.errors.length > 0}>
      <div
        class="fixed bottom-6 right-6 w-96 max-h-80 flex flex-col rounded-xl overflow-hidden z-50"
        style={{
          background: "var(--bg-panel)",
          border: "1px solid var(--border-red-danger)",
          "box-shadow": "0 0 24px var(--gold-glow)",
        }}
      >
        <div
          class="flex items-center justify-between px-4 py-2 shrink-0"
          style={{ "border-bottom": "1px solid var(--gold-line)" }}
        >
          <span style={{ color: "var(--text-red-danger)" }} class="text-sm">
            Import/export errors:
          </span>
          <div class="w-6 h-6 shrink-0">
            <SimpleButton
              onClick={clearAllArchiveErrors}
              color="var(--bg-red-danger)"
              borderColor="var(--border-red-danger)"
              textColor="var(--text-red-danger)"
              textSize="0.75rem"
            >
              <div class="i-ph-x inline-block" />
            </SimpleButton>
          </div>
        </div>

        <div class="flex flex-col gap-2 p-3 overflow-y-auto">
          <For each={compressionStore.errors}>
            {(err) => (
              <div
                class="flex flex-col gap-0.5 rounded-lg px-3 py-2"
                style={{
                  background: "var(--bg-card)",
                  border: "1px solid var(--border-red-danger)",
                }}
                title={err.archivePath}
              >
                <span class="text-sm" style={{ color: "var(--text)" }}>
                  error at {operationLabel[err.operation]}: {err.error}
                </span>
                <span
                  class="text-xs truncate"
                  style={{ color: "var(--text-muted)" }}
                >
                  {err.archivePath}
                </span>
              </div>
            )}
          </For>
        </div>
      </div>
    </Show>
  );
};

export default ExportImportErrorsOverlay;