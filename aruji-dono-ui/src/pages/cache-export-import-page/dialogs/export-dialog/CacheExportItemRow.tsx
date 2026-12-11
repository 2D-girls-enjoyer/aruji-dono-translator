import { Component } from "solid-js";

interface CacheExportItemRowProps {
  itemName: string;
  isSelected: boolean;
  onToggle: () => void;
  textSize: string;
  iconSize: string;
}

const CacheExportItemRow: Component<CacheExportItemRowProps> = (props) => {
  return (
    <div
      onClick={props.onToggle}
      class="flex items-center gap-3 px-4 py-3 rounded-lg border cursor-pointer transition-colors"
      style={{
        "border-color": props.isSelected ? "var(--gold)" : "var(--gold-line)",
        "background-color": props.isSelected ? "var(--gold-glow)" : "transparent",
      }}
    >
      <span
        class={props.isSelected ? "i-ph-check-square-fill" : "i-ph-square"}
        style={{
          width: props.iconSize,
          height: props.iconSize,
          color: props.isSelected ? "var(--gold)" : "var(--text-muted)",
          display: "inline-block",
        }}
      ></span>

      <span
        class="font-yusei truncate"
        style={{
          "font-size": props.textSize,
          color: props.isSelected ? "var(--text)" : "var(--text-muted)",
        }}
      >
        {props.itemName}
      </span>
    </div>
  );
};

export default CacheExportItemRow;