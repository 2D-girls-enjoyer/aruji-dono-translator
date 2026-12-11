import { Component } from "solid-js";
import SimpleButton from "../../../../components/commom/SimpleButton";

interface ImportArchiveRowProps {
  path: string;
  textSize: string;
  onDelete: (path: string) => void;
}

const ImportArchiveRow: Component<ImportArchiveRowProps> = (props) => {
  return (
    <div class="flex items-center gap-2 w-full shrink-0">
      <div
        class="flex-1 min-w-0 h-[2.25rem] px-3 flex items-center justify-center rounded-md font-yusei"
        style={{
          "font-size": props.textSize,
          color: "var(--text)",
          background: "var(--bg-card)",
          border: "1px solid var(--gold-line)",
        }}
        title={props.path}
      >
        <span class="truncate">{props.path}</span>
      </div>

      <div class="w-24 h-[2.25rem] shrink-0">
        <SimpleButton
          onClick={() => props.onDelete(props.path)}
          color="var(--bg-red-danger)"
          borderColor="var(--border-red-danger)"
          textColor="var(--text-red-danger)"
          cursor="pointer"
          textSize={props.textSize}
        >
          <span class="font-yusei">Delete</span>
        </SimpleButton>
      </div>
    </div>
  );
};

export default ImportArchiveRow;