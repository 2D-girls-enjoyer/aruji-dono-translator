import { Component, Show } from "solid-js";

export interface StepLabelProps {
  number?: number;
  label: string;
}

const StepLabel: Component<StepLabelProps> = (props) => (
  <div
    class="flex items-center gap-2 mb-2.5"
  >
    <Show when={props.number}>
      <span
        class="
          p-2.5
          inline-flex 
          items-center
          justify-center 
          w-[1.1rem] 
          h-[1.1rem]
          rounded-full
          bg-[var(--gold-glow)]
          text-[1rem]
          font-800
          text-[var(--gold)]
          shrink-0
          border-[0.1rem] 
          border-solid
          border-[var(--gold-dim)]"
      >
        {props.number}
      </span>
    </Show>
    
    <span
      class="
      text-[0.9rem]
      font-500
      text-[var(--text-muted)]
      tracking-wider"
    >
      {props.label}
    </span>
  </div>
);
 
export default StepLabel;