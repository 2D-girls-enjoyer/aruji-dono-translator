import { Component, Show, createEffect, createSignal, on } from "solid-js";
import CheckBox from "../../../../components/commom/CheckBox";
import SimpleButton from "../../../../components/commom/SimpleButton";
import { isValidLineLength, MAX_LINE_LENGTH, MIN_LINE_LENGTH, UMA_LINE_LENGTH } from "../commom/lineLenght";
import InputBar from "../../../../components/inputs/InputBar";

interface LineLengthSetterProps {
  lineSizeThreshold?: number;
  onSet: (value: number) => void;
  onTurnOff: () => void;
}

const LineLengthSetter: Component<LineLengthSetterProps> = (props) => {
  const [value, setValue] = createSignal("");

  createEffect(
    on(
      () => props.lineSizeThreshold,
      (size) => setValue(size ? String(size) : ""),
    ),
  );

  const isValid = () => isValidLineLength(value());
  const isChanged = () => Number(value()) !== (props.lineSizeThreshold ?? 0);
  const canSet = () => isValid() && isChanged();

  const handleSet = () => {
    if (canSet()) props.onSet(Number(value()));
  };

  return (
    <div class="flex flex-col items-center gap-3">
      <div class="flex items-center gap-3">
        <span class="font-yusei text-[0.8rem] text-[var(--text-muted)]">
          Characters per line
        </span>
        <div class="w-[8rem] h-[2rem]">
          <InputBar
            type="number"
            value={value}
            setValue={setValue}
            onKeyDown={(e: KeyboardEvent) => e.key === "Enter" && handleSet()}
            placeholder="Off"
            textSize="0.8rem"
          />
        </div>
        <div class="w-[4rem] h-[2rem]">
          <SimpleButton
            onClick={handleSet}
            borderColor={canSet() ? "var(--gold)" : "var(--gold-line)"}
            cursor={canSet() ? "pointer" : "default"}
            color={canSet() ? "var(--gold-glow)" : "transparent"}
            textColor={canSet() ? "var(--gold)" : "var(--text-hint)"}
            textSize="0.8rem"
          >
            <span class="font-yusei">Set</span>
          </SimpleButton>
        </div>
        <Show when={(props.lineSizeThreshold ?? 0) > 0}>
          <div class="w-[6rem] h-[2rem]">
            <SimpleButton
              onClick={props.onTurnOff}
              borderColor="var(--border-red-danger)"
              cursor="pointer"
              color="var(--bg-red-danger)"
              textColor="var(--text-red-danger)"
              textSize="0.8rem"
            >
              <span class="font-yusei">Set off</span>
            </SimpleButton>
          </div>
        </Show>
      </div>

      <CheckBox
        label={`Use recommended for Uma`}
        checked={() => value() === String(UMA_LINE_LENGTH)}
        onChange={(checked) => setValue(checked ? String(UMA_LINE_LENGTH) : "")}
      />

      <Show
        when={isValid()}
        fallback={
          <p class="text-[0.67rem] text-[var(--text-red-danger)]">
            Please enter a number from {MIN_LINE_LENGTH} to {MAX_LINE_LENGTH}, or 0 to turn it off.
          </p>
        }
      >
        <p class="text-[0.67rem] text-[var(--text-muted)]">
          {MIN_LINE_LENGTH} to {MAX_LINE_LENGTH} characters. Leave empty or use 0 to turn it off.
        </p>
      </Show>
    </div>
  );
};

export default LineLengthSetter;