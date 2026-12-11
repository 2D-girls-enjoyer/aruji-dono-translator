import { Component, Accessor, Show } from "solid-js";
import type { Setter } from "solid-js";
import CheckBox from "./CheckBox";
import InputBar from "../inputs/InputBar";

export const sanitizePort = (value: string) => value.replace(/\D/g, "");

export const isValidPort = (value: string) => {
  if (!/^\d+$/.test(value)) return false;
  const n = Number(value);
  return n >= 1 && n <= 65535;
};

interface PortFieldProps {
  value: Accessor<string>;
  onChange: (value: string) => void;
  lastPort?: string | null;
}

const PortField: Component<PortFieldProps> = (props) => {
  const lastPortStr = () => (props.lastPort != null ? String(props.lastPort) : null);
  const useLastPort = () => lastPortStr() !== null && props.value() === lastPortStr();
  const handleCheck = (checked: boolean) => {
    props.onChange(checked && lastPortStr() ? lastPortStr()! : "");
  };

  const handleInput = ((val: string | ((prev: string) => string)) => {
    const next = typeof val === "function" ? val(props.value()) : val;
    const clean = sanitizePort(next);
    props.onChange(clean);
    return clean;
  }) as Setter<string>;

  return (
    <div class="flex flex-col m-1.5">
      <div class="flex items-center gap-4 h-[2.5rem]">
        <div class="h-full max-w-[13rem] flex-1">
          <InputBar
            type="number"
            value={props.value}
            setValue={handleInput}
            placeholder="Port..."
            icon="i-ph-greater-than-bold"
            textSize="0.85rem"
          />
        </div>

        <Show when={lastPortStr() !== null}>
          <CheckBox label="Use the last port" checked={useLastPort} onChange={handleCheck} />
        </Show>
      </div>

      <Show when={props.value().length > 0 && !isValidPort(props.value())}>
        <p class="text-xs mt-1" style={{ color: "var(--text-red-danger)" }}>
          Enter a valid port (1–65535)
        </p>
      </Show>
    </div>
  );
};

export default PortField;