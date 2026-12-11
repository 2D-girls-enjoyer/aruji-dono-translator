import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import {
  addArchiveEntry,
  addArchiveError,
  compressionStore,
  removeArchiveEntry,
  setOperationActive,
  updateArchiveProgress,
  type ArchiveStage,
} from "../store/compressDecompressStore";

interface ArchiveProgressPayload {
  archive_index: number;
  archive_count: number;
  archive_name: string;
  stage: ArchiveStage;
}

interface ArchiveFailurePayload {
  archive_path: string;
  archive_name: string;
  error: string;
}

type CompressOutcome =
  | { status: "completed"; archives: string[] }
  | { status: "cancelled" };

export type DecompressOutcome =
  | { kind: "completed"; archives: string[] }
  | { kind: "cancelled" };

class CompressionDriver {
  private initialized = false;

  public readonly store = compressionStore;

  public async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    await Promise.all([
      listen<ArchiveProgressPayload>("cache-compress-progress", (e) =>
        updateArchiveProgress("compress", e.payload)
      ),
      listen<ArchiveProgressPayload>("cache-decompress-progress", (e) =>
        updateArchiveProgress("decompress", e.payload)
      ),
      listen<ArchiveFailurePayload>("cache-decompress-error", (e) =>
        addArchiveError("decompress", e.payload)
      ),
    ]);
  }

  public async cancelCompression() {
    await invoke("cancel_compression");
  }

  public async cancelDecompression() {
    await invoke("cancel_decompression");
  }

  public async compressCaches(cacheNames: string[], outputDir: string): Promise<string[]> {
    if (this.store.compressing) {
      throw new Error("Already compressing");
    }

    setOperationActive("compress", true);
    cacheNames.forEach((name) => {
      addArchiveEntry(name, "compress");
    });

    try {
      const outcome = await invoke<CompressOutcome>("compress_caches", {
        cacheNames,
        outputDir,
      });

      if (outcome.status === "cancelled") {
        return [""];
      }

      return outcome.archives;
    } finally {
      cacheNames.forEach((name) => {
        removeArchiveEntry(name, "compress");
      });
      setOperationActive("compress", false);
    }
  }

  public async decompressCaches(archives: string[]): Promise<DecompressOutcome> {
    if (this.store.decompressing) {
      throw new Error("Already decompressing");
    }
  
    setOperationActive("decompress", true);
    const names = archives.map((path) => this.fileNameOf(path));
    names.forEach((name) => {
      addArchiveEntry(name, "decompress");
    });
  
    try {
      return await invoke<DecompressOutcome>("decompress_caches", { archives });
    } finally {
      names.forEach((name) => {
        removeArchiveEntry(name, "decompress");
      });
      setOperationActive("decompress", false);
    }
  }

  private fileNameOf(path: string): string {
    return path.replace(/\\/g, "/").split("/").pop() ?? path;
  }
}

export default new CompressionDriver();