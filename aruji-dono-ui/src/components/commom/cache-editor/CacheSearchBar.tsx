import { Component, createSignal, onMount, onCleanup, Setter } from "solid-js";
import { SearchColumn } from "../../../drivers/cacheDriver";
import SimpleButton from "../SimpleButton";
import InputBar from "../../inputs/InputBar";


export interface CacheSearchBarProps {
  onSearch: (column: SearchColumn, query: string) => void;
  onClear: () => void;
}

interface SearchGroupConfig {
  column: SearchColumn;
  label: string;
  placeholder: string;
}

const STACK_THRESHOLD_REM = 50;

const remToPx = (rem: number): number => {
  const rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
  return rem * rootFontSize;
};

interface SearchGroupProps {
  config: SearchGroupConfig;
  query: () => string;
  setQuery: Setter<string>;
  onSearch: (column: SearchColumn, query: string) => void;
}

const SearchGroup: Component<SearchGroupProps> = (props) => {
  const [hovered, setHovered] = createSignal(false);

  const borderColor = () => {
    return hovered() ? "var(--gold)" : "var(--gold-line)";
  };

  const bgColor = () => {
    return hovered() ? "var(--gold-glow)" : "transparent";
  };

  return (
    <div class="flex flex-col gap-1 flex-1 min-w-0">
      <span class="text-xs font-700 select-none px-0.5 text-[var(--gold)]">
        {props.config.label}
      </span>
      <div class="flex gap-1.5 h-9">
        <InputBar
          value={props.query}
          setValue={props.setQuery}
          placeholder={props.config.placeholder}
          onKeyDown={(e) => e.key === "Enter" && props.onSearch(props.config.column, props.query())}
        />
        <div class="w-16 shrink-0 h-full">
          <SimpleButton
            onClick={() => props.onSearch(props.config.column, props.query())}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            color={bgColor()}
            borderColor={borderColor()}
            textColor="var(--gold)"
            textSize="0.8rem"
            cursor="pointer"
          >
            Search
          </SimpleButton>
        </div>
      </div>
    </div>
  );
};

const CacheSearchBar: Component<CacheSearchBarProps> = (props) => {
  const [stacked, setStacked] = createSignal(false);
  const [jpQuery, setJpQuery] = createSignal("");
  const [enQuery, setEnQuery] = createSignal("");
  const [labelQuery, setLabelQuery] = createSignal("");
  const [clearHovered, setClearHovered] = createSignal(false);
  let containerRef: HTMLDivElement | undefined;
  let resizeObserver: ResizeObserver | undefined;

  onMount(() => {
    if (containerRef) {
      const thresholdPx = remToPx(STACK_THRESHOLD_REM);
      setStacked(containerRef.getBoundingClientRect().width < thresholdPx);

      resizeObserver = new ResizeObserver((entries) => {
        const width = entries[0]?.contentRect.width ?? 0;
        setStacked(width < thresholdPx);
      });
      resizeObserver.observe(containerRef);
    }
  });

  onCleanup(() => resizeObserver?.disconnect());

  const handleClear = () => {
    setJpQuery("");
    setEnQuery("");
    setLabelQuery("");
    props.onClear();
  };

  return (
    <div class="flex flex-col w-full gap-3">
      <div
        ref={containerRef}
        class="flex w-full gap-3"
        style={{ "flex-direction": stacked() ? "column" : "row" }}
      >
        <SearchGroup
          config={{ column: "jp", label: "Search by japanese", placeholder: "Search japanese..." }}
          query={jpQuery}
          setQuery={setJpQuery}
          onSearch={props.onSearch}
        />
        <SearchGroup
          config={{ column: "en", label: "Search by translated", placeholder: "Search translated..." }}
          query={enQuery}
          setQuery={setEnQuery}
          onSearch={props.onSearch}
        />
        <SearchGroup
          config={{ column: "label", label: "Search by notes", placeholder: "Search notes..." }}
          query={labelQuery}
          setQuery={setLabelQuery}
          onSearch={props.onSearch}
        />
      </div>
      <div class="flex justify-center">
        <div class="w-32 h-9">
          <SimpleButton
            onClick={handleClear}
            onMouseEnter={() => setClearHovered(true)}
            onMouseLeave={() => setClearHovered(false)}
            color={clearHovered() ? "var(--gold-glow)" : "transparent"}
            borderColor={clearHovered() ? "var(--gold)" : "var(--gold-line)"}
            textColor="var(--gold)"
            textSize="0.8rem"
            cursor="pointer"
          >
            Clear
          </SimpleButton>
        </div>
      </div>
    </div>
  );
};

export default CacheSearchBar;