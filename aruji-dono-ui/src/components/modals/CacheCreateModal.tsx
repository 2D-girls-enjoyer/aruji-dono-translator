import { createSignal, Show, type Component } from "solid-js";
import Modal from "./Modal";
import InputBar from "../inputs/InputBar";
import { closeModal } from "../../store/appStateStore";


export interface CacheCreateModalProps {
  onCreate: (entry: { japanese: string; translated: string; notes: string }) => void;
  onCancel?: () => void;
}

const CacheCreateModal: Component<CacheCreateModalProps> = (props) => {
  const [japanese, setJapanese] = createSignal("");
  const [translated, setTranslated] = createSignal("");
  const [notes, setNotes] = createSignal("");
  const [attemptedSubmit, setAttemptedSubmit] = createSignal(false);

  const japaneseFilled = () => japanese().trim().length > 0;
  const translatedFilled = () => translated().trim().length > 0;
  const canCreate = () => japaneseFilled() && translatedFilled();
  
  const japaneseError = () => attemptedSubmit() && !japaneseFilled();
  const translatedError = () => attemptedSubmit() && !translatedFilled();

  const reset = () => {
    setJapanese("");
    setTranslated("");
    setNotes("");
    setAttemptedSubmit(false);
  };

  const handleCancel = () => {
    reset();
    props.onCancel?.();
    closeModal();
  };

  const handleCreate = () => {
    if (!canCreate()) {
      setAttemptedSubmit(true);
      return;
    }
    props.onCreate({
      japanese: japanese().trim(),
      translated: translated().trim(),
      notes: notes().trim(),
    });
    reset();
  };

  return (
    <Modal
      open
      icon="i-mdi-plus-circle-outline"
      title="New Cache Entry"
      onClose={handleCancel}
      actions={[
        {
          label: "Cancel",
          variant: "danger",
          onClick: handleCancel,
        },
        {
          label: "Create",
          variant: "primary",
          onClick: handleCreate,
        },
      ]}
    >
      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-1">
          <label class="text-[0.7rem]" style={{ color: "var(--gold)" }}>
            Japanese
          </label>
          <div class="h-9">
            <InputBar
              value={japanese}
              setValue={setJapanese}
              placeholder="日本語..."
              textSize="0.8rem"
            />
          </div>
          <Show when={japaneseError()}>
            <span class="text-[0.65rem]" style={{ color: "var(--text-red-danger)" }}>
              Japanese is required
            </span>
          </Show>
        </div>

        <div class="flex flex-col gap-1">
          <label class="text-[0.7rem]" style={{ color: "var(--gold)" }}>
            Translated
          </label>
          <div class="h-9">
            <InputBar
              value={translated}
              setValue={setTranslated}
              placeholder="Translation..."
              textSize="0.8rem"
            />
          </div>
          <Show when={translatedError()}>
            <span class="text-[0.65rem]" style={{ color: "var(--text-red-danger)" }}>
              Translation is required
            </span>
          </Show>
        </div>

        <div class="flex flex-col gap-1">
          <label class="text-[0.7rem]" style={{ color: "var(--gold)" }}>
            Notes
          </label>
          <div class="h-9">
            <InputBar
              value={notes}
              setValue={setNotes}
              placeholder="Optional notes..."
              textSize="0.8rem"
            />
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default CacheCreateModal;