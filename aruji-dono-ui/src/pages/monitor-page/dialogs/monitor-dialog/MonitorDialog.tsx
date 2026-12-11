import {
  Accessor,
  Component,
  For,
  Setter,
  Show,
  batch,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
} from "solid-js";
import InputBar from "../../../../components/inputs/InputBar";
import SimpleButton from "../../../../components/commom/SimpleButton";
import { sameAttempts } from "../../../../shared/translationAttempt";
import { TranslationEntryAttempt } from "../../../../drivers/serverDriver";
import appProcess from "../../../../process/appProcess";
import Dialog from "../../../../components/commom/Dialog";
import AttemptItem from "../../../../components/commom/translation-attempt/AttemptItem";

const POLL_INTERVAL_MS = 2000;

interface SearchRowProps {
  label: string;
  placeholder: string;
  value: Accessor<string>;
  setValue: Setter<string>;
  onSearch: () => void;
}

const SearchRow: Component<SearchRowProps> = (props) => (
  <div class="flex flex-col gap-1">
    <span class="text-xs font-bold text-[var(--gold)] font-[Yusei_Magic]">{props.label}</span>
    <div class="flex gap-2 h-9">
      <div class="flex-1">
        <InputBar
          value={props.value}
          setValue={props.setValue}
          placeholder={props.placeholder}
          onKeyDown={(e) => {
            if (e.key === "Enter") props.onSearch();
          }}
        />
      </div>
      <div class="w-20">
        <SimpleButton
          onClick={props.onSearch}
          color="var(--bg-card)"
          borderColor="var(--gold-line)"
          textColor="var(--gold)"
          cursor="pointer"
          textSize="0.875rem"
        >
          Search
        </SimpleButton>
      </div>
    </div>
  </div>
);

const MonitorDialog: Component = () => {
  const [attempts, setAttempts] = createSignal<TranslationEntryAttempt[]>([], {
    equals: sameAttempts,
  });

  const [jpInput, setJpInput] = createSignal("");
  const [translationInput, setTranslationInput] = createSignal("");
  const [jpQuery, setJpQuery] = createSignal("");
  const [translationQuery, setTranslationQuery] = createSignal("");

  const [showWarning, setShowWarning] = createSignal(true);


  const applyJpSearch = () => setJpQuery(jpInput());
  const applyTranslationSearch = () => setTranslationQuery(translationInput());
  let listRef: HTMLDivElement | undefined;

  const clearSearch = () => {
    batch(() => {
      setJpInput("");
      setTranslationInput("");
      setJpQuery("");
      setTranslationQuery("");
    });
    listRef?.scrollTo({ top: 0 });
  };


  const reversed = createMemo(() => attempts().toReversed());


  const filtered = createMemo(() => {
    const jp = jpQuery().trim().toLowerCase();
    const tr = translationQuery().trim().toLowerCase();
    if (!jp && !tr) return reversed();

    return reversed().filter(
      (a) =>
        (!jp || a.jp.toLowerCase().includes(jp)) &&
        (!tr || a.translation.toLowerCase().includes(tr)),
    );
  });

  onMount(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      const result = await appProcess.getDefaultModeRecentTranslations();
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
    <Dialog title={"Translation attempts monitor"}>
      <div class="flex flex-col gap-4 w-full">
        <Show when={showWarning()}>
          <div
            class="
              flex 
              items-start 
              gap-2 
              rounded-lg 
              border 
              border-solid 
              border-[var(--gold-dim)] 
              bg-[var(--gold-glow)] 
              p-2 
              text-[0.77rem] 
              text-[var(--text)]"
            role="note"
          >
            <p class="flex-1">
              <strong class="text-[var(--gold)]">Heads up:</strong> this list is only a temporary
              view. It is kept while the app is running, and when you close the app everything shown
              here disappears for good.
            </p>
            <button
              onClick={() => setShowWarning(false)}
              aria-label="Close warning"
              class="
                bg-transparent 
                border-none
                cursor-pointer
                text-[var(--text-muted)]
                hover:text-[var(--gold)] 
                transition-colors 
                duration-200 
                p-0.5"
            >
              <span class="i-ph-x inline-block" />
            </button>
          </div>
        </Show>

        <Show when={reversed().length > 0}>
          <SearchRow
            label="Search by japanese"
            placeholder="ダイワスカーレットが一番"
            value={jpInput}
            setValue={setJpInput}
            onSearch={applyJpSearch}
          />
          <SearchRow
            label="Search by translated"
            placeholder="Daiwa Scarlet is the number one"
            value={translationInput}
            setValue={setTranslationInput}
            onSearch={applyTranslationSearch}
          />
          <div class="w-[10rem] h-9 mx-auto">
              <SimpleButton
                onClick={clearSearch}
                color="var(--bg-card)"
                borderColor="var(--gold-line)"
                textColor="var(--gold)"
                cursor="pointer"
                textSize="0.875rem"
              >
                Clear Search
              </SimpleButton>
          </div>
        </Show>

        <div class="w-full rounded-lg border border-solid border-[var(--gold-line)] mt-3">
  
          <div ref={listRef} class="flex flex-col gap-2 p-2 max-h-72 overflow-y-auto">
            <Show
              when={reversed().length > 0}
              fallback={
                <p class="p-4 text-center text-sm text-[var(--text-muted)]">
                  No translations have been made yet. They will show up here as soon as you
                  translate something.
                </p>
              }
            >
              <Show
                when={filtered().length > 0}
                fallback={
                  <p class="p-4 text-center text-sm text-[var(--text-muted)]">
                    Nothing matches your search.
                  </p>
                }
              >
                <For each={filtered()}>{(attempt) => <AttemptItem attempt={attempt} isForMonitor={true} />}</For>
              </Show>
            </Show>
          </div>
        </div>
      </div>
    </Dialog>
  );
};

export default MonitorDialog;