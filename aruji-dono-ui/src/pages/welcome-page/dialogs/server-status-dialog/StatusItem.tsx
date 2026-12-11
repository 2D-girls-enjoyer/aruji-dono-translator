import { Component } from "solid-js";

interface StatusItemProps {
  label: string;
  textValue: string;
  textColor?: string;
}

const StatusItem: Component<StatusItemProps> = (props) => {
  return (
    <div class="flex flex-wrap gap-1 items-baseline justify-center ">
      <span
        class="
        leading-none
        text-[var(--text-muted)] 
        text-[0.95rem] 
        font-600 
        tracking-widest 
        whitespace-nowrap"
      >
        {props.label}:
      </span>
      <span 
        class="leading-none text-[0.85rem]"
        style={{color: props.textColor || "var(--gold-dim)"}}
      >
        {props.textValue}
      </span>
    </div>
  )
}

export default StatusItem;