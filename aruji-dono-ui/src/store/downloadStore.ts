import { createStore, produce } from "solid-js/store";

export interface DownloadEntry {
  fileName: string;
  url: string;
  percent: number;
  downloaded: number;
  total: number;
}

export const [downloadStore, setDownloadStore] = createStore<{ downloads: DownloadEntry[] }>({
  downloads: [],
});

export function addDownloadEntry(fileName: string, url: string): void {
  setDownloadStore(
    produce((s) => {
      s.downloads.push({ fileName, url, percent: 0, downloaded: 0, total: 0 });
    })
  );
}

export function removeDownloadEntry(fileName: string): void {
  setDownloadStore(
    produce((s) => {
      const idx = s.downloads.findIndex((d) => d.fileName === fileName);
      if (idx === -1) return;
      s.downloads.splice(idx, 1);
    })
  );
}

export function resetDownloadEntryProgress(fileName: string, url: string): void {
  setDownloadStore(
    produce((s) => {
      const entry = s.downloads.find((d) => d.fileName === fileName);
      if (!entry) return;
      entry.url = url;
      entry.downloaded = 0;
      entry.total = 0;
      entry.percent = 0;
    })
  );
}