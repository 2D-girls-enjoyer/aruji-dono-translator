import { Component } from "solid-js";
import SimpleButton from "../SimpleButton";



export interface CacheCreateButtonProps {
  onCreate: () => void;
  disabled?: boolean;
}

const CacheCreateButton: Component<CacheCreateButtonProps> = (props) => {
  return (
    <div class="w-8 h-8">
      <SimpleButton
        onClick={props.onCreate}
        disabled={props.disabled}
        color="var(--bg-card)"
        borderColor="var(--gold-line)"
        textColor="var(--gold)"
        cursor={props.disabled ? "default" : "pointer"}
      >
        <div
          class="i-ph-plus-bold w-3 h-3"
          style={{ opacity: props.disabled ? 0.4 : 1 }}
        ></div>
      </SimpleButton>
    </div>
  );
};

export default CacheCreateButton;