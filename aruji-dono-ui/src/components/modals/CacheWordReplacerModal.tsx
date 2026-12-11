import InputBar from "../inputs/InputBar";
import Modal from "./Modal";
import { Component, createSignal, Show } from "solid-js";
import { closeModal } from "../../store/appStateStore";
import SimpleButton from "../commom/SimpleButton";

export type WordReplacerColumn = "en" | "notes";

export interface CacheWordReplacerModalProps {
  onReplace: (entry: { search: string, replace: string, column: WordReplacerColumn }) => void;
  onCancel?: () => void;
}

const CacheWordReplacerModal: Component<CacheWordReplacerModalProps> = (props) => {
  const [search, setSearch] = createSignal("");
  const [replace, setReplace] = createSignal("");
  const [column, setColumn] = createSignal<WordReplacerColumn>("en");

  const [attemptedSubmit, setAttemptedSubmit] = createSignal(false);
  
  const searchFilled = () => search().trim().length > 0;
  const replaceFilled = () => replace().trim().length > 0;

  const canSend = () => searchFilled() && replaceFilled();

  const searchError = () => attemptedSubmit() && !searchFilled();
  const replaceError = () => attemptedSubmit() && !replaceFilled();

  const reset = () => {
    setSearch("");
    setReplace("");
    setColumn("en");
    setAttemptedSubmit(false);
  };

  const handleCancel = () => {
    reset();
    props.onCancel?.();
    closeModal();
  };

  const handleCreate = () => {
    if (!canSend()) {
      setAttemptedSubmit(true);
      return;
    }

    props.onReplace({
      replace: replace().trim(),
      search: search().trim(),
      column: column(),
    });

    reset();
  };

  return (
    <Modal
      open
      icon="i-mdi-plus-circle-outline"
      title="Word Replacer"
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
            Replace exact every
          </label>
          <div class="h-9">
            <InputBar
              value={search}
              setValue={setSearch}
              placeholder="Word or phrase"
              textSize="0.8rem"
            />
          </div>
          <Show when={searchError()}>
            <span class="text-[0.65rem]" style={{ color: "var(--text-red-danger)" }}>
              Word or phrase to be replaced is required
            </span>
          </Show>
        </div>

        <div class="flex flex-col gap-1">
          <label class="text-[0.7rem]" style={{ color: "var(--gold)" }}>
            By
          </label>
          <div class="h-9">
            <InputBar
              value={replace}
              setValue={setReplace}
              placeholder="New word or phrase."
              textSize="0.8rem"
            />
          </div>
          <Show when={replaceError()}>
            <span class="text-[0.65rem]" style={{ color: "var(--text-red-danger)" }}>
              New word or phrase to replace is required
            </span>
          </Show>
        </div>

        <div class="flex flex-col gap-1">
          <label class="text-[0.7rem]" style={{ color: "var(--gold)" }}>
            Apply to
          </label>
          <div class="flex gap-0 h-8">
            <div class="flex-1 h-full">
              <SimpleButton
                onClick={() => setColumn("en")}
                color={column() === "en" ? "var(--gold)" : "transparent"}
                borderColor="var(--gold-line)"
                textColor={column() === "en" ? "var(--bg-card)" : "var(--gold)"}
                textSize="0.75rem"
                cursor="pointer"
              >
                Translation
              </SimpleButton>
            </div>
            <div class="flex-1 h-full">
              <SimpleButton
                onClick={() => setColumn("notes")}
                color={column() === "notes" ? "var(--gold)" : "transparent"}
                borderColor="var(--gold-line)"
                textColor={column() === "notes" ? "var(--bg-card)" : "var(--gold)"}
                textSize="0.75rem"
                cursor="pointer"
              >
                Notes
              </SimpleButton>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export default CacheWordReplacerModal;