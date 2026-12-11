import { createStore, produce } from "solid-js/store";

export type ArchiveOperation = "compress" | "decompress";

export type ArchiveStage = "collecting" | "compressing" | "extracting" | "done";

export interface ArchiveEntry {
  archiveName: string;
  operation: ArchiveOperation;
  archiveIndex: number;
  archiveCount: number;
  stage: ArchiveStage;
}

export interface ArchiveError {
  archivePath: string;
  archiveName: string;
  operation: ArchiveOperation;
  error: string;
}

interface CompressionState {
  archives: ArchiveEntry[];
  errors: ArchiveError[];
  compressing: boolean;
  decompressing: boolean;
}

export const [compressionStore, setCompressionStore] = createStore<CompressionState>({
  archives: [],
  errors: [],
  compressing: false,
  decompressing: false,
});
export function setOperationActive(operation: ArchiveOperation, active: boolean): void {
  setCompressionStore(operation === "compress" ? "compressing" : "decompressing", active);
}

export function addArchiveEntry(archiveName: string, operation: ArchiveOperation): void {
  setCompressionStore(
    produce((s) => {
      if (s.archives.some((a) => a.archiveName === archiveName && a.operation === operation)) return;
      s.archives.push({
        archiveName,
        operation,
        archiveIndex: 0,
        archiveCount: 0,
        stage: operation === "compress" ? "collecting" : "extracting",
      });
    })
  );
}

export function removeArchiveEntry(archiveName: string, operation: ArchiveOperation): void {
  setCompressionStore(
    produce((s) => {
      const idx = s.archives.findIndex((a) => a.archiveName === archiveName && a.operation === operation);
      if (idx === -1) return;
      s.archives.splice(idx, 1);
    })
  );
}

export function updateArchiveProgress(
  operation: ArchiveOperation,
  payload: {
    archive_index: number;
    archive_count: number;
    archive_name: string;
    stage: ArchiveStage;
  }
): void {
  setCompressionStore(
    produce((s) => {
      const entry = s.archives.find((a) => a.archiveName === payload.archive_name && a.operation === operation);
      if (!entry) return;
      entry.archiveIndex = payload.archive_index;
      entry.archiveCount = payload.archive_count;
      entry.stage = payload.stage;
    })
  );
}

export function addArchiveError(
  operation: ArchiveOperation,
  payload: { archive_path: string; archive_name: string; error: string }
): void {
  setCompressionStore(
    produce((s) => {
      const idx = s.archives.findIndex(
        (a) => a.archiveName === payload.archive_name && a.operation === operation
      );
      if (idx !== -1) s.archives.splice(idx, 1);

      s.errors.push({
        archivePath: payload.archive_path,
        archiveName: payload.archive_name,
        operation,
        error: payload.error,
      });
    })
  );
}

export function clearAllArchiveErrors(): void {
  setCompressionStore("errors", []);
}