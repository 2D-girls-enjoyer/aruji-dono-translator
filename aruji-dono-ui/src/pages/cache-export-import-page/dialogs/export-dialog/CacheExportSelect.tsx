import { createMemo, createSignal, For, Show, Component, Accessor, Setter } from "solid-js";
import { serverStore } from "../../../../store/serverStore";
import InputBar from "../../../../components/inputs/InputBar";
import SimpleButton from "../../../../components/commom/SimpleButton";
import CacheExportItemRow from "./CacheExportItemRow";

interface CacheExportSelectProps {
  textSize: string;
  iconsSize: string;
  selected: Accessor<string[]>;
  setSelected: Setter<string[]>;
  onExport: () => void;
}

const CacheExportSelect: Component<CacheExportSelectProps> = (props) => {
  const [query, setQuery] = createSignal("");
  const [exportHovered, setExportHovered] = createSignal(false);

  const filtered = createMemo(() => {
    const availableCaches = serverStore.availableCaches;
    if (!availableCaches) return [];

    const q = query().toLowerCase().trim();
    return q
      ? availableCaches.filter((i) => i.toLowerCase().includes(q))
      : availableCaches;
  });

  const hasSelection = createMemo(() => props.selected().length > 0);

  const exportBtnBorder = () =>
    hasSelection() && exportHovered() ? "var(--gold-dim)" : "var(--gold-line)";
  const exportBtnColor = () =>
    hasSelection() && exportHovered() ? "var(--bg-hover)" : "transparent";
  const exportBtnTextColor = () =>
    hasSelection() ? "var(--gold)" : "var(--text-hint)";

  function toggleCache(name: string) {
    const current = props.selected();
    props.setSelected(
      current.includes(name)
        ? current.filter((c) => c !== name)
        : [...current, name]
    );
  }

  return (
    <div class="w-full max-w-3xl mx-auto px-6 py-8 flex flex-col gap-4 h-full min-h-0">
      <div class="flex items-center gap-2 h-[2.5rem]">
        <div class="flex-[5] h-full">
          <InputBar
            value={query}
            setValue={setQuery}
            placeholder="Search…"
            icon="i-ph-magnifying-glass-bold"
            iconSize={props.iconsSize}
            textSize={props.textSize}
            type="text" />
        </div>

        <div class="flex-[1] h-full font-yusei">
          <SimpleButton
            onClick={() => {
              if (hasSelection()) props.onExport();
            }}
            onMouseEnter={() => hasSelection() && setExportHovered(true)}
            onMouseLeave={() => setExportHovered(false)}
            borderColor={exportBtnBorder()}
            cursor={hasSelection() ? "pointer" : "not-allowed"}
            color={exportBtnColor()}
            textColor={exportBtnTextColor()}
            disabled={!hasSelection()}
          >
            <span class="i-ph-export-bold w-5 h-5"></span>
            <span class="font-yusei" style={{ "font-size": props.textSize }}>
              Export
            </span>
          </SimpleButton>
        </div>
      </div>

      <div class="flex flex-col gap-1 flex-[1] max-h-[22rem] overflow-y-auto pr-1">
        <Show
          when={filtered().length > 0}
          fallback={
            <div class="py-10 px-4 rounded-lg text-center text-[0.8rem] tracking-wide text-[var(--text-hint)] border border-dashed border-[var(--gold-line)]">
              {query() ? `No results for "${query()}"` : "No caches available"}
            </div>
          }
        >
          <For each={filtered()}>
            {(item) => (
              <CacheExportItemRow
                onToggle={() => toggleCache(item)}
                isSelected={props.selected().includes(item)}
                itemName={item}
                textSize={props.textSize}
                iconSize={props.iconsSize}
              />
            )}
          </For>
        </Show>
      </div>
    </div>
  );
};

export default CacheExportSelect;