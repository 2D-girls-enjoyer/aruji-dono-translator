import { Component, createSignal, Show } from "solid-js";
import IndicatorDot from "../commom/IndicatorDot";

export interface CacheItemRowProps {
  onDeleteClick: (e: MouseEvent) => void;
  onSelect: () => void;
  itemName: string;
  isSelected: boolean;
  textSize?: string;
  iconSize?: string;
}

const CacheItemRow: Component<CacheItemRowProps> = (props: CacheItemRowProps) => {
  const [isDeleteBtnHovered, setDeleteBtnHovered] = createSignal<boolean>(false);

  return (
    <div
      class="
        relative
        flex
        items-center 
        justify-between 
        px-6
        py-3 
        rounded-lg 
        bg-[var(--bg-card)] 
        border 
        border-[var(--gold-line)] 
        hover:bg-[var(--bg-hover)] 
        hover:border-[var(--gold-dim)]
        cursor-pointer"
      onClick={props.onSelect}
    >      
      <Show when={props.isSelected}>
        <div class="absolute 
          top-1/2 
          -translate-y-1/2 
          left-[0.45rem]"
        >
          <IndicatorDot diameter="0.4rem"/>
        </div>
      </Show>

      <span class="
        text-[var(--text)]
        truncate"
        style={{"font-size": props.textSize || "0.9rem"}}

      >
        {props.itemName}
      </span>

      <button
        onClick={(e) => {
          e.stopPropagation(); // 👈 prevents bubbling to the div
          props.onDeleteClick(e as any);
        }}
        onMouseEnter={() => setDeleteBtnHovered(true)}
        onMouseLeave={() => setDeleteBtnHovered(false)}
        class="
        rounded-md 
        cursor-pointer 
        flex 
        items-center 
        justify-center 
        p-1 
        bg-transparent 
        border-transparent
        border-[1.5px]
        border-solid
        hover:bg-[var(--bg-red-danger)] 
        hover:border-[var(--border-red-danger)]"
      >
        <span class="i-ph-trash-bold"
          style={{ 
            color: isDeleteBtnHovered() ? "var(--text-red-danger)" : "var(--text-hint)",
            "font-size": props.iconSize || "1.2rem"
          }}      
        ></span>
      </button>
    </div>
  )
}

export default CacheItemRow;