import { Component } from "solid-js";

import { LoadModelType } from "./LoadModelDialog";
import SimpleButton from "../../../../components/commom/SimpleButton";

interface ActionBarProps {
  canConfirm: boolean;
  loadModelType: LoadModelType;
  onConfirm: () => void;
}

const ActionBar: Component<ActionBarProps> = (props) => (
  <div class="flex justify-end">
    <div class="gap-2 pt-1.5 w-[10rem] h-[2.5rem] items-center">
      <SimpleButton
        onClick={props.onConfirm} 
        disabled={!props.canConfirm}
        borderColor={props.canConfirm ? "var(--gold)" : "var(--gold-line)"}
        cursor={props.canConfirm ? "pointer" : "not-allowed"}
        color={props.canConfirm ? "var(--gold-glow)" : "transparent"}
        textColor={props.canConfirm ? "var(--gold)" : "var(--text-hint)"}
        textSize="0.8rem"
      >
        <div class="
          i-ph-power-bold
          w-5 
          h-5"      
        ></div>
        <span class="font-yusei">
          {props.loadModelType === "start" ? "Start server" : "Update Configs"}
        </span>
      </SimpleButton>
    </div>
  </div>
  
);
 
export default ActionBar;