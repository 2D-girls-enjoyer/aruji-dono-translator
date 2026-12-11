import { Component } from "solid-js";
import Modal from "./Modal";
import { closeModal } from "../../store/appStateStore";

const PlaceholderTipModal: Component = () => {
  const codeClass =
    "px-1 rounded border border-solid border-[var(--gold-line)] text-[var(--gold)]";

  return (
    <Modal
      open
      icon="i-mdi-lightbulb-on-outline"
      title="Placeholder tip"
      onClose={closeModal}
      actions={[{ label: "はいはい", variant: "primary", onClick: closeModal }]}
    >
      <div class="flex flex-col gap-3 text-[0.8rem] text-[var(--text)]">
        <p>
          Type <code class={codeClass}>{"{originalTxt}"}</code> anywhere in your translation
          placeholder and it will be replaced by the original Japanese text.
        </p>

        <p class="text-[var(--text-muted)]">
          Useful to help the translator have an idea of what was the original text in the game/VN
        </p>

        <div
          class="flex flex-col gap-1 p-2 rounded-lg border border-solid border-[var(--gold-line)]
                 bg-[var(--bg-panel)]"
        >
          <span class="text-[0.7rem]" style={{ color: "var(--gold)" }}>
            Example
          </span>
          <span>
            You write: <code class={codeClass}>{"Curren Chan good ending arc: {originalTxt}!"}</code>
          </span>
          <span class="text-[var(--text-muted)]">
            Shown as: Curren Chan good ending arc: (the Japanese text)!
          </span>
        </div>
      </div>
    </Modal>
  );
};

export default PlaceholderTipModal;