import { Accessor, createSignal, Setter, JSX, Component } from "solid-js";


interface InputBarProps {
  value: Accessor<string>;
  setValue: Setter<string>;
  onKeyDown?: JSX.EventHandlerUnion<HTMLInputElement, KeyboardEvent>;
  placeholder?: string;
  type?: "text" | "number";
  readOnly?: boolean;
  icon?: string;
  iconSize?: string;
  textSize?: string;
}

const sanitizeNumber = (raw: string): string => {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const firstDot = cleaned.indexOf(".");
  if (firstDot === -1) return cleaned;
  return (
    cleaned.slice(0, firstDot + 1) +
    cleaned.slice(firstDot + 1).replace(/\./g, "")
  );
};

const InputBar: Component<InputBarProps> = (props: InputBarProps) => {
  const [focused, setFocused] = createSignal(false);
  const isNumber = () => props.type === "number";

  const handleInput: JSX.EventHandlerUnion<HTMLInputElement, InputEvent> = (e) => {
    if (props.readOnly) return;

    const el = e.currentTarget;
    const next = isNumber() ? sanitizeNumber(el.value) : el.value;

    if (el.value !== next) el.value = next;
    props.setValue(next);
  };

  return (
    <div
      class={`
        relative 
        flex 
        items-center 
        gap-1 
        bg-[var(--bg-card)] 
        border 
        border-solid 
        rounded-lg 
        px-2.5  
        transition-all 
        duration-200
        h-full
        w-full
        border
        ${props.readOnly ? "cursor-not-allowed" : ""}`
      }
      style={{
        "border-color": focused() ? "var(--gold)" : "var(--gold-line)",
      }}
    >
      <span
        class={`
          font-[Yusei_Magic] 
          select-none 
          transition-colors 
          duration-200
          ${props.icon}`}
        style={{
          color: focused() ? "var(--gold)" : "var(--text-hint)",
          "font-size": props.iconSize ?? "0.875rem",
        }}
      ></span>

      <input
        type="text"
        inputmode={isNumber() ? "decimal" : undefined}
        value={props.value()}
        placeholder={props.placeholder ?? ""}
        readOnly={props.readOnly}
        onInput={handleInput}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={props.onKeyDown}
        class={`
          flex-1 
          min-w-0
          bg-transparent 
          border-none 
          outline-none
          text-[var(--text)] 
          placeholder-[var(--text-hint)] 
          font-[Yusei_Magic] 
          tracking-wide
          ${props.readOnly ? "cursor-not-allowed" : ""}`}
        style={{
          "font-size": props.textSize ?? "0.875rem",
          "caret-color": props.readOnly ? "transparent" : undefined,
        }}
      />
    </div>
  );
};

export default InputBar;