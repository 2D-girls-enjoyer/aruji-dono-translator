import { Component, JSX } from "solid-js";
import StatusItem from "./StatusItem";
import SectionDivider from "../../../../components/commom/SectionDivider";
import SimpleButton from "../../../../components/commom/SimpleButton";
import LineLengthSetter from "./LineBreakerSetter";


interface OnlineServerProps {
  currentModel: string;
  currentPort: string;
  onConfigBtnClick: JSX.EventHandler<HTMLButtonElement, MouseEvent>;
  onTurnOffBtnClick: JSX.EventHandler<HTMLButtonElement, MouseEvent>;
  onSetLineLength: (value: number) => void;
  onTurnOffLineLength: () => void;
  currentCache?: string;
  currentLineBreakSize?: number
}

const OnlineServerPanel: Component<OnlineServerProps> = (props) => {
  return (
    <>
      <SectionDivider />
        <div class="flex justify-center gap-9">
          <StatusItem 
            label="Port" 
            textValue={props.currentPort} 
          />
          <StatusItem 
            label="Cache" 
            textColor={props.currentCache ? undefined : "var(--text-red-danger)"} 
            textValue={props.currentCache || "No cache"} 
          />
          <StatusItem 
            label="Model"
            textColor={props.currentModel ? undefined : "var(--text-red-danger)"} 
            textValue={props.currentModel || "No model loaded"}
          />
        </div>
        <SectionDivider />
        <LineLengthSetter
          lineSizeThreshold={props.currentLineBreakSize}
          onSet={props.onSetLineLength}
          onTurnOff={props.onTurnOffLineLength}
        />
        <div class="flex flex-row gap-2 justify-center mt-9">
          <div class="w-[8rem] h-[2rem]">
            <SimpleButton
              onClick={props.onConfigBtnClick} 
              borderColor="var(--gold)"
              cursor="pointer"
              color="var(--gold-glow)"
              textColor="var(--gold)"
              textSize="0.8rem"
            >
              <div class="
                i-ph-gear-bold
                w-5 
                h-5"      
              ></div>
              <span class="font-yusei">Change setup</span>
            </SimpleButton>
          </div>
          <div class="w-[8rem] h-[2rem]">
            <SimpleButton 
              onClick={props.onTurnOffBtnClick} 
              borderColor="var(--border-red-danger)"
              cursor="pointer"
              color="var(--bg-red-danger)"
              textColor="var(--text-red-danger)"
              textSize="0.8rem"
            >
              <div class="
                i-ph-power-bold
                w-5 
                h-5"      
              ></div>
              <span class="font-yusei">Turn off</span>
            </SimpleButton>
          </div>
        </div>
    </>
  )
}


export default OnlineServerPanel;