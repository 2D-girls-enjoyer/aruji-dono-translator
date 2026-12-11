import { Component, createSignal, onMount } from "solid-js";
import InputBar from "../../../../../components/inputs/InputBar";
import SimpleButton from "../../../../../components/commom/SimpleButton";
import { showPlaceholderTipModal } from "../../../../../store/appStateStore";
import appProcess from "../../../../../process/appProcess";

const PlaceholderPanel: Component = () => {
  const [translation, setTranslation] = createSignal("");
  const [label, setLabel] = createSignal("");

  onMount(async () => {
    const result = await appProcess.getTranslatorPlaceholder();

    if (!result) return;

    setTranslation(result.translationPlaceholder ?? "");
    setLabel(result.labelPlaceholder ?? "");
  });

  const onSet = async (translation: string, label: string) => {
    await appProcess.setTranslatorModePlaceholder({
      translationPlaceholder: translation.trim(),
      labelPlaceholder: label.trim()
    });
  }

  const onReset = async () => {
    const result = await appProcess.resetTranslatorPlaceholderToDefault();
    
    if (!result) return;

    setTranslation(result.translationPlaceholder ?? "");
    setLabel(result.labelPlaceholder ?? "");
  }

  return (
    <div
      class="
        flex
        flex-col
        gap-2
        p-3
        rounded-lg
        border
        border-solid
        border-[var(--gold-line)]
        bg-[var(--bg-panel)]"
    >
      <span class="text-base text-[var(--text)]">Set the placeholder</span>

      <div class="flex flex-col gap-1 min-w-0">
        <span class="text-xs text-[var(--text-muted)]">Translation</span>
        <div class="h-8">
          <InputBar value={translation} setValue={setTranslation} placeholder="Tamamo valentine event"/>
        </div>

        <a
          href="#"
          class="self-start text-xs underline cursor-pointer hover:opacity-80"
          style={{ color: "var(--gold)" }}
          onClick={(e) => {
            e.preventDefault();
            showPlaceholderTipModal();
          }}
        >
          Click here to get a cool tip
        </a>

        <span class="text-xs text-[var(--text-muted)] mt-4">Label (optional)</span>
        <div class="h-8">
          <InputBar value={label} setValue={setLabel} placeholder="First gameplay @ 02/02/2025"/>
        </div>
      </div>

      <div class="flex justify-end gap-2 mt-2">
        <div class="w-32 h-8">
          <SimpleButton
            onClick={onReset}
            color="var(--bg-red-danger)"
            borderColor="var(--border-red-danger)"
            textColor="var(--text-red-danger)"
            textSize="0.875rem"
            cursor="pointer"
          >
            <p>Reset to default</p>
          </SimpleButton>
        </div>

        <div class="w-14 h-8">
          <SimpleButton
            onClick={() => onSet(translation(), label())}
            color="var(--gold-glow)"
            borderColor="var(--gold)"
            textColor="var(--gold)"
            textSize="0.875rem"
            cursor="pointer"
          >
            <p>Set</p>
          </SimpleButton>
        </div>
      </div>
    </div>
  );
};

export default PlaceholderPanel;