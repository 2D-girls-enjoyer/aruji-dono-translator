import { Accessor, Component, Setter, Show } from "solid-js";
import InputBar from "../../../../components/inputs/InputBar";
import CheckBox from "../../../../components/commom/CheckBox";
import { isValidLineLength, MAX_LINE_LENGTH, MIN_LINE_LENGTH, UMA_LINE_LENGTH } from "../commom/lineLenght";

export interface LineBreakFieldProps {
  value: Accessor<string>;
  setValue: Setter<string>;
}

const LineBreakField: Component<LineBreakFieldProps> = (props) => {
  const isUma = () => props.value() === String(UMA_LINE_LENGTH);

  return (
    <div class="flex flex-col gap-2">
      <p class="text-[0.75rem] text-[var(--text-muted)] max-w-[32rem]">
        Some games have large text or small text boxes, so long translations can
        run off the screen. Choose how many characters fit on one line, and longer
        text will continue on the next line. Leave it empty or set zero to turn off.
      </p>

      <div class="flex flex-wrap items-center gap-4">
        <div class="w-[12rem] h-[2.5rem]">
          <InputBar
            type="number"
            value={props.value}
            setValue={props.setValue}
            placeholder="Characters per line"
            icon="i-ph-text-aa inline-block"
            textSize="0.85rem"
          />
        </div>

        <CheckBox
          label={`Use recommended for Uma`}
          checked={isUma}
          onChange={(checked) =>
            props.setValue(checked ? String(UMA_LINE_LENGTH) : "")
          }
        />
      </div>

      <Show
        when={isValidLineLength(props.value())}
        fallback={
          <p class="text-[0.67rem] pl-1 text-[var(--text-red-danger)]">
            Please enter a number from {MIN_LINE_LENGTH} to {MAX_LINE_LENGTH}, or leave it empty.
          </p>
        }
      >
        <p class="text-[0.67rem] pl-1 text-[var(--text-muted)]">
          You can choose from {MIN_LINE_LENGTH} to {MAX_LINE_LENGTH} characters per line.
        </p>
      </Show>
    </div>
  );
};

export default LineBreakField;