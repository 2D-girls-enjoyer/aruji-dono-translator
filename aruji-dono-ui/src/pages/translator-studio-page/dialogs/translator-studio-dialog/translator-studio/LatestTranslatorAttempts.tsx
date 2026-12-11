import { Component, createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { TranslationEntryAttempt } from "../../../../../drivers/serverDriver";
import appProcess from "../../../../../process/appProcess";
import AttemptItem from "../../../../../components/commom/translation-attempt/AttemptItem";
import { sameAttempts } from "../../../../../shared/translationAttempt";

const POLL_INTERVAL_MS = 2500;


const LatestTranslatorAttempts: Component = () => {
  const [open, setOpen] = createSignal(false);
  const [attempts, setAttempts] = createSignal<TranslationEntryAttempt[]>([], {
    equals: sameAttempts,
  });

  const reversed = createMemo(() => attempts().toReversed());

  onMount(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      const result = await appProcess.getTranslatorModeRecentTranslations();
      if (disposed) return;
      if (result === undefined) return;

      setAttempts(result);
      timer = setTimeout(poll, POLL_INTERVAL_MS);
    };

    poll();

    onCleanup(() => {
      disposed = true;
      if (timer !== undefined) clearTimeout(timer);
    });
  });

  return (
    <div
      class="
        w-full
        rounded-lg
        border
        border-solid
        border-[var(--gold-line)]
        bg-[var(--bg-panel)]"
    >
      <button
        onClick={() => setOpen(!open())}
        class="
          flex
          items-center
          justify-between
          w-full
          px-3
          py-2
          bg-transparent
          border-none
          cursor-pointer
          text-sm
          text-[var(--text)]
          font-[Yusei_Magic]"
      >
        Latest translations attempt
        <span
          class={`
            i-ph-caret-down
            inline-block
            text-[var(--gold)]
            transition-transform
            duration-200
            ${open() ? "rotate-180" : ""}`}
        />
      </button>

      <Show when={open()}>
        <div class="flex flex-col gap-2 p-2 max-h-72 overflow-y-auto">
          <For each={reversed()}>
            {(attempt) => <AttemptItem attempt={attempt} isForMonitor={false} />}
          </For>
        </div>
      </Show>
    </div>
  );
};

export default LatestTranslatorAttempts;