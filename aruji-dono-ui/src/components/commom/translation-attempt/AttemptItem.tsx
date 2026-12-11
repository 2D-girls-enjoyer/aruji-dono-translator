import { Component, Show } from "solid-js";
import AttemptField from "./AttemptField";
import { TranslationEntryAttempt } from "../../../drivers/serverDriver";

const AttemptItem: Component<{ attempt: TranslationEntryAttempt, isForMonitor: boolean }> = (props) => {
  const noCacheSelected = () =>
    props.attempt.using_cache === false && !props.attempt.from_cache;

  return (
    <div
      class="
        flex
        flex-col
        gap-0.5
        px-3
        py-2
        text-sm
        rounded-lg
        border
        border-solid
        border-[var(--gold-line)]
        bg-[var(--bg-card)]"
    >
      <AttemptField name="japanese" value={props.attempt.jp} />
      <AttemptField name={`translation ${props.isForMonitor ? "" : "placeholder"}`} value={props.attempt.translation} />
      <Show when={!props.isForMonitor}>
        <AttemptField name={`label ${props.isForMonitor ? "" : "placeholder"}`} value={props.attempt.label ?? "-"} />
      </Show>
      <span
        classList={{
          "text-orange-600": props.attempt.from_cache,
          "text-blue-400": noCacheSelected(),
          "text-green-400": !props.attempt.from_cache && !noCacheSelected(),
        }}
      >
        {props.attempt.from_cache
          ? "(=) Translation ALREADY WAS ON cache"
          : noCacheSelected()
            ? "(-) Translation MADE BUT NO CACHE was selected"
            : "(+) Translation INSERTED at cache"}
      </span>
    </div>
  );
};

export default AttemptItem;