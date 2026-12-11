import { Component, createSignal, Show } from "solid-js";
import IndicatorDot from "../../../../components/commom/IndicatorDot";


// ─── Enum & descriptions ────────────────────────────────────────────────────

export enum HardwareMode {
  CPU  = "CPU",
  GPU  = "GPU",
  AUTO = "AUTO",
}

const HARDWARE_META: Record<
  HardwareMode,
  { label: string; description: string }
> = {
  [HardwareMode.CPU]: {
    label: "CPU",
    description:
      "Runs entirely on your processor. The full model is loaded into system RAM. Slower, but works on any machine without a dedicated GPU.",
  },
  [HardwareMode.GPU]: {
    label: "GPU",
    description:
      "Loads the full model into VRAM for maximum throughput. Requires enough free VRAM to fit the model. Fastest option when available.",
  },
  [HardwareMode.AUTO]: {
    label: "AUTOMATIC",
    description:
      "Lets the algorithm decide the optimal CPU/GPU layer split based on your available VRAM and RAM. Best balance for mixed hardware.",
  },
};

interface HardwareCardProps {
  mode: HardwareMode;
  selected: boolean;
  onSelect: () => void;
}

const HardwareCard: Component<HardwareCardProps> = (props) => {
  const [hovered, setHovered] = createSignal(false);

  const meta = () => HARDWARE_META[props.mode];

  const borderColor = () => {
    if (props.selected) return "var(--gold)";
    if (hovered()) return "var(--gold-dim)";
    return "var(--gold-line)";
  };

  const bgColor = () => {
    if (props.selected) return "var(--gold-glow)";
    if (hovered()) return "var(--bg-hover)";
    return "var(--bg-card)";
  };

  return (
    <button
      onClick={props.onSelect}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      class="
        font-yusei
        relative
        flex
        flex-col
        gap-2.5
        px-2.5
        py-3
        rounded-xl
        text-left
        outline-none
        flex-1
        min-w-0"
      style={{
        cursor: "pointer",
        border: `1.5px solid ${borderColor()}`,
        background: bgColor(),
        transition: "all 0.18s ease",
        "box-shadow": props.selected
          ? "0 0 18px rgba(201,168,76,0.12), inset 0 0 0 1px rgba(201,168,76,0.08)"
          : "none",
      }}
    >
      <Show when={props.selected}>
        <div class="absolute top-[0.5rem] right-[0.5rem]">
          <IndicatorDot diameter="0.5rem" />
        </div>
      </Show>

      <span
        class={`
          text-[0.9rem]
          leading-[1.35]
          transition-colors
          duration-[180ms]
          pr-[14px]
          tracking-[0.1rem]
          font-900
          ${props.selected
            ? "font-800 text-[var(--gold)]"
            : "font-200 text-[var(--text)]"}`
        }
      >
        {meta().label}
      </span>

      <span
        class="
          text-[0.7rem]
          font-light
          text-[var(--text-hint)]
          leading-tight
          tracking-wider"
      >
        {meta().description}
      </span>
    </button>
  );
};

export default HardwareCard;