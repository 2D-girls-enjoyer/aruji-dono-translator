import { Component } from "solid-js";

interface CheckBoxProps {
  label: string;
  checked: () => boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  textSize?: string;
}

const CheckBox: Component<CheckBoxProps> = (props) => {
  return (
    <label
      class={`
        relative
        flex
        items-center
        gap-2
        select-none
        font-[Yusei_Magic]
        tracking-wide
        transition-colors
        duration-200
        ${props.disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
      style={{
        color: props.checked() ? "var(--gold)" : "var(--text-muted)",
        "font-size": props.textSize ?? "0.8rem",
      }}
    >
      <input
        type="checkbox"
        class="sr-only peer"
        checked={props.checked()}
        disabled={props.disabled}
        onChange={(e) => props.onChange(e.currentTarget.checked)}
      />

      {/* custom box */}
      <span
        class="
          flex
          items-center
          justify-center
          w-4
          h-4
          rounded
          border
          border-solid
          transition-all
          duration-200
          peer-focus-visible:ring-1"
        style={{
          "background-color": props.checked() ? "var(--gold)" : "var(--bg-card)",
          "border-color": props.checked() ? "var(--gold)" : "var(--gold-line)",
          "--tw-ring-color": "var(--gold)",
        }}
      >
        <span
          class="i-ph-check-bold"
          style={{
            color: "var(--text-darkened)",
            "font-size": "0.7rem",
            opacity: props.checked() ? 1 : 0,
            transition: "opacity 200ms",
          }}
        />
      </span>

      <span>{props.label}</span>
    </label>
  );
};

export default CheckBox;