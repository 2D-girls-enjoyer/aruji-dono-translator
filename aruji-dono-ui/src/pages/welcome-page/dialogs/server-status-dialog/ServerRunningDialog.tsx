import { Component, JSX, Show } from "solid-js";
import OnlineServerPanel from "./OnlineServerPanel";
import SectionDivider from "../../../../components/commom/SectionDivider";
import IndicatorDot from "../../../../components/commom/IndicatorDot";
import Dialog from "../../../../components/commom/Dialog";

interface ServerRunninDialogProps {
  isServerOnline: boolean;
  currentModel: string;
  currentPort: string;
  onConfigBtnClick: JSX.EventHandler<HTMLButtonElement, MouseEvent>;
  onTurnOffBtnClick: JSX.EventHandler<HTMLButtonElement, MouseEvent>;
  onSetLineLength: (value: number) => void;
  onTurnOffLineLength: () => void;
  currentLineBreakSize?: number
  currentCache?: string;
}

const ServerRunninDialog: Component<ServerRunninDialogProps> = (props) =>{
  return (
    <Dialog title="Translator server status">
      <SectionDivider />
      <div class="
        flex 
        justify-center 
        items-baseline 
        gap-3"
      >
        <IndicatorDot
            diameter="0.9rem" 
            boderColor="1.5px solid var(--text-hint)"
            color={props.isServerOnline ? "var(--ok-green)" : "var(--text-red-danger)"} />
        <Show when={!props.isServerOnline}>
          <p class="
            text-[1rem]
            text-[var(--text-muted)]"
          >
            Server offline
          </p>
        </Show>
        <Show when={props.isServerOnline}>
          <p class="
            text-[1rem] 
            text-[var(--text)]"
          >
            Server online
          </p>
        </Show>        
      </div>
      <Show when={props.isServerOnline}>
        <OnlineServerPanel 
          currentModel={props.currentModel}
          currentPort={props.currentPort}
          currentCache={props.currentCache}
          onConfigBtnClick={props.onConfigBtnClick}
          onTurnOffBtnClick={props.onTurnOffBtnClick}
          currentLineBreakSize={props.currentLineBreakSize}
          onSetLineLength={props.onSetLineLength}
          onTurnOffLineLength = {props.onTurnOffLineLength}
        />
      </Show>
    </Dialog>
  )
  
}

export default ServerRunninDialog;