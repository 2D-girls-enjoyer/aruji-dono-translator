import { createStore } from "solid-js/store";
import { produce } from "solid-js/store";
import { ServerSpecialMode } from "../drivers/serverDriver";

export interface ServerStore {
  port?: string;
  model?: string;
  cache?: string;
  specialMode?: ServerSpecialMode,
  availableModels?: string[];
  availableCaches?: string[];
  lineSizeThreshold?: number
}

export const [serverStore, setServerStore] = createStore<ServerStore>({
  cache: undefined,
  model: undefined,
  port: undefined,
  availableModels: undefined,
  availableCaches: undefined,
  lineSizeThreshold: 0,
})

export function addCacheToStore(name: string) {
  if (!serverStore.availableCaches) {
    setServerStore("availableCaches", [name]);
    return;
  }
  setServerStore("availableCaches", produce((caches) => {
    caches?.unshift(name);
  }));
}

export function removeCacheFromStore(name: string) {
  if (!serverStore.availableCaches) return;
  setServerStore("availableCaches", produce((caches) => {
    if (!caches) return;
    const idx = caches.indexOf(name);
    if (idx !== -1) caches.splice(idx, 1);
  }));
}

export function removeModelFromStore(fileName: string) {
  if (!serverStore.availableModels) return;
  setServerStore("availableModels", produce((models) => {
    if (!models) return;
    const idx = models.indexOf(fileName);
    if (idx !== -1) models.splice(idx, 1);
  }));
}