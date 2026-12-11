import { Component, createSignal } from "solid-js";
import SimpleButton from "../../../../components/commom/SimpleButton";
import IndicatorDot from "../../../../components/commom/IndicatorDot";

interface CacheToggleButtonProps {
  label: string;
  selected: boolean;
  onSelect: () => void;
  variant: "yes" | "no";
}

const CacheToggleButton: Component<CacheToggleButtonProps> = (props) => {
  const [hovered, setHovered] = createSignal(false);
 
  const borderColor = () => {
    if (props.selected) return props.variant === "yes" ? "var(--gold)" : "var(--border-red-danger)";
    return hovered() ? "var(--gold-dim)" : "var(--gold-line)";
  };
 
  const bgColor = () => {
    if (props.selected)
      return props.variant === "yes" ? "var(--gold-glow)" : "var(--bg-red-danger)";
    return hovered() ? "var(--bg-hover)" : "transparent";
  };
 
  const textColor = () => {
    if (props.selected) return props.variant === "yes" ? "var(--gold)" : "var(--text-red-danger)";
    return hovered() ? "var(--text)" : "var(--text-muted)";
  };
 
  return (
    <SimpleButton
      onClick={props.onSelect}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      borderColor={borderColor()}
      color={bgColor()}
      cursor="pointer"
      textColor={textColor()}
    >
      <div class="
        flex 
        items-baseline 
        gap-1"
      >
        <IndicatorDot
          diameter="8px" 
          boderColor={props.selected ? "none" : "1.5px solid var(--text-hint)"}
          color={props.selected
            ? props.variant === "yes" ? "var(--gold)" : "var(--text-red-danger)"
            : "transparent"}/>
    
        <span class="font-yusei text-[0.75rem]">{props.label}</span>
      </div>
      
    </SimpleButton>
  );
};
 
export default CacheToggleButton;