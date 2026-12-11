import { For, Show, type Component } from "solid-js";
import { downloadStore } from "../../../store/downloadStore";
import SimpleButton from "../../commom/SimpleButton";
import downloadDriver from "../../../drivers/dowloadDriver"


const DownloadOverlay: Component = () => {
  return (
    <Show when={downloadStore.downloads.length > 0}>
      <div class="fixed top-4 right-4 z-50 flex flex-col gap-2 w-72">
        <For each={downloadStore.downloads}>
          {(dl) => (
            <div class="bg-[var(--bg-panel)] border border-[var(--gold-dim)] rounded-lg p-3 shadow-lg">
              <div class="flex items-center justify-between mb-2 gap-2">
                <span class="font-yusei text-[0.7rem] text-[var(--gold)] truncate max-w-[65%]">
                  {dl.fileName}
                </span>

                <div class="w-[4.5rem] h-[1.6rem] shrink-0">
                  <SimpleButton
                    onClick={() => downloadDriver.cancel(dl.fileName)}
                    borderColor="var(--border-red-danger)"
                    cursor="pointer"
                    color="var(--bg-red-danger)"
                    textColor="var(--text-red-danger)"
                    textSize="0.65rem"
                  >
                    <span class="font-yusei">Cancel</span>
                  </SimpleButton>
                </div>
              </div>

              <div class="w-full h-1.5 bg-[var(--bg)] rounded-full overflow-hidden">
                <div
                  class="h-full bg-[var(--gold)] transition-all duration-150"
                  style={{ width: `${dl.percent}%` }}
                />
              </div>

              <div class="flex justify-between mt-1">
                <span class="text-[0.65rem] text-[var(--text-muted)]">
                  {(dl.downloaded / 1e9).toFixed(2)} / {(dl.total / 1e9).toFixed(2)} GB
                </span>
                <span class="text-[0.65rem] text-[var(--text-muted)]">{dl.percent.toFixed(0)}%</span>
              </div>
            </div>
          )}
        </For>
      </div>
    </Show>
  );
};

export default DownloadOverlay;