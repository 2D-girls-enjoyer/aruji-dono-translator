import { Component } from "solid-js";
import SimpleButton from "../SimpleButton";

export interface CacheReplaceWordButtonProps {
  onCreate: () => void;
  disabled?: boolean;
}

const CacheReplaceWordButton: Component<CacheReplaceWordButtonProps> = (props) => {
  return (
    <div class="w-35 h-8">
      <SimpleButton
        onClick={props.onCreate}
        disabled={props.disabled}
        color="var(--bg-card)"
        borderColor="var(--gold-line)"
        textColor="var(--gold)"
        cursor={props.disabled ? "default" : "pointer"}
      >
        <div class="flex gap-1 items-center">
          <span class="
            i-ph-arrows-left-right-bold
            w-5
            h-5"
          ></span>
          <span class="
            font-yusei 
            tracking-widest 
            text-[0.65rem] 
            leading-none"
          >
            Replace words
          </span>
        </div>
      </SimpleButton>
    </div>
  );
};

export default CacheReplaceWordButton;