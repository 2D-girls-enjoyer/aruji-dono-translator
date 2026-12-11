import { Component, For, Show } from "solid-js";
import ImportArchiveRow from "./ImportArchiveRow";

interface ImportArchiveListProps {
  paths: string[];
  textSize: string;
  onDelete: (path: string) => void;
}

const ImportArchiveList: Component<ImportArchiveListProps> = (props) => {
  return (
    <Show
      when={props.paths.length > 0}
      fallback={
        <div class="flex-1 min-h-0 flex items-center justify-center">
          <span class="font-yusei" style={{ "font-size": props.textSize, color: "var(--text-hint)" }}>
            No archives selected
          </span>
        </div>
      }
    >
      <div class="flex-1 min-h-0 overflow-y-auto flex flex-col gap-2 pr-1">
        <For each={props.paths}>
          {(path) => <ImportArchiveRow path={path} textSize={props.textSize} onDelete={props.onDelete} />}
        </For>
      </div>
    </Show>
  );
};

export default ImportArchiveList;