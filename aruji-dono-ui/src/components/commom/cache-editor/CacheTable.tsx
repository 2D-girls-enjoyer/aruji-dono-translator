import { Component, createEffect, For, Show } from "solid-js";
import { TranslationEntry } from "../../../drivers/cacheDriver";

export const ROW_HEIGHT_REM = 2.125;

export interface CacheTableProps {
  entries: TranslationEntry[];
  selectedJp: string | null;
  onSelect: (entry: TranslationEntry) => void;
}

const CacheTable: Component<CacheTableProps> = (props) => {
  let scrollRef: HTMLDivElement | undefined;

  createEffect(() => {
    props.entries;
    if (scrollRef) scrollRef.scrollTop = 0;
  });

  return (
    <div
      ref={scrollRef}
      class="h-full w-full overflow-y-auto rounded-lg border border-solid"
      style={{ "border-color": "var(--gold-line)", background: "var(--bg-card)" }}
    >
      <table class="w-full border-collapse table-fixed">
        <thead class="sticky top-0 z-10" style={{ background: "var(--bg-panel)" }}>
          <tr>
            <th class="w-[38%] text-left px-2.5 py-1.5 font-700" style={{ color: "var(--gold)" }}>Japanese</th>
            <th class="w-[38%] text-left px-2.5 py-1.5 font-700" style={{ color: "var(--gold)" }}>Translated</th>
            <th class="w-[24%] text-left px-2.5 py-1.5 font-700" style={{ color: "var(--gold)" }}>Notes</th>
          </tr>
        </thead>
        <tbody>
          <For each={props.entries}>
            {(entry) => {
              const isSelected = () => props.selectedJp === entry.jp;
              return (
                <tr
                  onClick={() => props.onSelect(entry)}
                  class="cursor-pointer transition-colors duration-150"
                  style={{
                    height: `${ROW_HEIGHT_REM}rem`,
                    background: isSelected() ? "var(--gold-glow)" : "transparent",
                  }}
                  onMouseEnter={(e) => { if (!isSelected()) e.currentTarget.style.background = "var(--bg-hover)"; }}
                  onMouseLeave={(e) => { if (!isSelected()) e.currentTarget.style.background = "transparent"; }}
                >
                  <td class="px-2.5 truncate" style={{ color: "var(--text)", "border-top": "1px solid var(--gold-line)" }}>{entry.jp}</td>
                  <td class="px-2.5 truncate" style={{ color: "var(--text)", "border-top": "1px solid var(--gold-line)" }}>{entry.en}</td>
                  <td class="px-2.5 truncate" style={{ color: "var(--text)", "border-top": "1px solid var(--gold-line)" }}>{entry.label ?? ""}</td>
                </tr>
              );
            }}
          </For>
        </tbody>
      </table>

      <Show when={props.entries.length === 0}>
        <div class="flex items-center justify-center py-6" style={{ color: "var(--text-hint)" }}>
          No entries found
        </div>
      </Show>
    </div>
  );
};

export default CacheTable;