import { Component, createMemo, Show } from "solid-js";
import { ArchiveOperation, compressionStore } from "../../../../store/compressDecompressStore";
import SimpleButton from "../../../../components/commom/SimpleButton";


interface ExportImportProgressProps {
  textSize: string;
  operation: ArchiveOperation;
  destination: string;
  onCancel: () => void;
}

const ExportImportProgress: Component<ExportImportProgressProps> = (props) => {
  const current = createMemo(() =>
    compressionStore.archives.find((a) => a.operation === props.operation)
  );

  const isActive = createMemo(() =>
    props.operation === "compress" ? compressionStore.compressing : compressionStore.decompressing
  );

  const isDone = createMemo(() => !isActive() && current() !== undefined);

  const label = props.operation === "compress" ? "Exporting" : "Importing";

  return (
    <div class="w-full max-w-3xl mx-auto px-6 py-8 flex flex-col gap-4 h-full min-h-0">
      <span class="font-yusei" style={{ "font-size": props.textSize, color: "var(--gold)" }}>
        {isDone() ? `${label} complete` : `${label}…`}
      </span>

      <Show
        when={current()}
        fallback={
          <span class="font-yusei" style={{ "font-size": props.textSize, color: "var(--text-muted)" }}>
            Preparing…
          </span>
        }
      >
        {(entry) => (
          <div class="flex flex-col gap-1 font-yusei" style={{ "font-size": props.textSize, color: "var(--text)" }}>
            <span>
              Cache <span style={{ color: "var(--gold)" }}>{entry().archiveIndex}</span> OF{" "}
              <span style={{ color: "var(--gold)" }}>{entry().archiveCount}</span>
            </span>
            <span>
              {label} now: <span style={{ color: "var(--gold)" }}>{entry().archiveName}</span>
            </span>
            <span>
              Status: <span style={{ color: "var(--gold)" }}>{isDone() ? "done" : entry().stage}</span>
            </span>
          </div>
        )}
      </Show>

      <span class="font-yusei" style={{ "font-size": props.textSize, color: "var(--text-muted)" }}>
        {props.operation === "compress" ? `Exporting to ${props.destination}` : `Importing from ${props.destination}`}
      </span>

      <div class="flex-[1]"></div>

      <div class="w-32 h-[2.5rem] font-yusei">
        <SimpleButton
          onClick={props.onCancel}
          borderColor="var(--gold-line)"
          cursor="pointer"
          color="transparent"
          textColor="var(--gold)"
          textSize={props.textSize}
        >
          <span class="font-yusei">{isDone() ? "Close" : "Cancel"}</span>
        </SimpleButton>
      </div>
    </div>
  );
};

export default ExportImportProgress;