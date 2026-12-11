import { Component, Accessor, Setter, createSignal } from "solid-js";
import SimpleButton from "../SimpleButton";

export interface CacheEditPanelProps {
  jp: Accessor<string>; setJp: Setter<string>;
  en: Accessor<string>; setEn: Setter<string>;
  label: Accessor<string>; setLabel: Setter<string>;
  disabled: boolean;
  onSave: () => void;
  onDelete: () => void;
}

const textareaStyle = { color: "var(--text)", background: "var(--bg-card)", "border-color": "var(--gold-line)" };

const CacheEditPanel: Component<CacheEditPanelProps> = (props) => {
  const [saveBtnHovered, setSaveBtnHovered] = createSignal(false);

  const saveBtnBorderColor = () => {
    if (props.disabled) {
      return "var(--gold-line)";
    }
    return saveBtnHovered() ? "var(--gold)" : "var(--gold-line)";
  };
  
  const saveBtnBgColor = () => {
    if (props.disabled) {
      return "transparent";
    }

    return saveBtnHovered() ? "var(--gold-glow)": "transparent";
  };

  const saveBtnTextColor = () => {
    if (props.disabled) {
      return "var(--text-hint)";
    }

    return saveBtnBgColor() ? "var(--gold)" : "var(--gold-dim)"
  }
  
  const deleteBtnBgColor = () => {
    return props.disabled ?  "transparent": "var(--bg-red-danger)";
  };
  
  const deleteBtnTextColor = () => {
    return props.disabled ? "var(--text-hint)" : "var(--text-red-danger)"
  }

  return (
    <div class="flex gap-2 w-full">
      <div class="flex flex-col gap-1.5 flex-1 min-w-0">
        <textarea value={props.jp()} onInput={(e) => props.setJp(e.currentTarget.value)}
          disabled={props.disabled} rows={5} placeholder="Full japanese text"
          class="w-full resize-none rounded-lg border border-solid px-2.5 py-1.5 outline-none font-[Yusei_Magic] text-sm"
          style={textareaStyle} />
        <textarea value={props.en()} onInput={(e) => props.setEn(e.currentTarget.value)}
          disabled={props.disabled} rows={5} placeholder="Full translation text"
          class="w-full resize-none rounded-lg border border-solid px-2.5 py-1.5 outline-none font-[Yusei_Magic] text-sm"
          style={textareaStyle} />
        <textarea value={props.label()} onInput={(e) => props.setLabel(e.currentTarget.value)}
          disabled={props.disabled} rows={5} placeholder="Full notes text"
          class="w-full resize-none rounded-lg border border-solid px-2.5 py-1.5 outline-none font-[Yusei_Magic] text-sm"
          style={textareaStyle} />
      </div>

      <div class="shrink-0 flex flex-col justify-center gap-3 w-[6rem]">
        <div class="h-40 flex items-stretch">
          <SimpleButton
            onClick={props.onSave}
            onMouseEnter={() => setSaveBtnHovered(true)}
            onMouseLeave={() => setSaveBtnHovered(false)}
            disabled={props.disabled}
            cursor={props.disabled ? "not-allowed" : "pointer"}
            color={saveBtnBgColor()}
            borderColor={saveBtnBorderColor()} 
            textColor={saveBtnTextColor()}
            textSize="0.8rem"
          >
            Save
          </SimpleButton>
        </div>
        <div class="h-9 flex items-stretch">
          <SimpleButton
            onClick={props.onDelete} 
            disabled={props.disabled}
            color={deleteBtnBgColor()}
            borderColor="var(--border-red-danger)" 
            textColor={deleteBtnTextColor()}
            textSize="0.8rem" 
            cursor={props.disabled ? "not-allowed" : "pointer"}
          >
            Delete
          </SimpleButton>
        </div>
      </div>
    </div>
  );
};

export default CacheEditPanel;