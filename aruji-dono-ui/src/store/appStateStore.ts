import { createStore } from "solid-js/store";

export enum ModalType {
  NONE = "NONE",
  LOADING = "LOADING",
  CONFIRM = "CONFIRM",
  ERROR = "ERROR",
  CREATE_CACHE_ENTRY = "CREATE_CACHE_ENTRY",
  WORD_REPLACER = "WORD_REPLACER",
  PLACEHOLDER_TIP = "PLACEHOLDER_TIP",
  TRANSLATOR_MODE_START = "TRANSLATOR_MODE_START",
}

interface NoneModalState {
  type: ModalType.NONE;
}

export interface LoadingModalState {
  type: ModalType.LOADING;
  title?: string;
  message?: string;
}

export interface ConfirmModalState {
  type: ModalType.CONFIRM;
  title: string;
  message?: string;
  danger?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel?: () => void;
}

export interface ErrorModalState {
  type: ModalType.ERROR;
  title?: string;
  message: string;
}

export interface CreateCacheEntryModalState {
  type: ModalType.CREATE_CACHE_ENTRY;
  onCreate: (entry: { japanese: string; translated: string; notes: string }) => void;
  onCancel?: () => void;
}

export interface CacheWordReplacerModalState {
  type: ModalType.WORD_REPLACER;
  onReplace: (entry: { search: string, replace: string, column: string }) => void;
  onCancel?: () => void;
}

export interface PlaceholderTipModalState {
  type: ModalType.PLACEHOLDER_TIP;
}

export interface TranslatorModeStartModalState {
  type: ModalType.TRANSLATOR_MODE_START;
  onConfirm: (port: string) => void;
  onCancel?: () => void;
}

export type ModalState =
  | NoneModalState
  | LoadingModalState
  | ConfirmModalState
  | ErrorModalState
  | CreateCacheEntryModalState
  | CacheWordReplacerModalState
  | PlaceholderTipModalState
  | TranslatorModeStartModalState;

export interface AppState {
  isColdStarting: boolean;
  isServerOnline: boolean;
  modal: ModalState;
}

export const [appStateStore, setAppStateStore] = createStore<AppState>({
  isColdStarting: false,
  isServerOnline: false,
  modal: { type: ModalType.NONE },
});

export const closeModal = () => setAppStateStore("modal", { type: ModalType.NONE });

export const showLoadingModal = (title?: string, message?: string) =>
  setAppStateStore("modal", { type: ModalType.LOADING, title, message });

export const showConfirmModal = (opts: Omit<ConfirmModalState, "type">) =>
  setAppStateStore("modal", { type: ModalType.CONFIRM, ...opts });

export const showErrorModal = (message: string, title?: string) =>
  setAppStateStore("modal", { type: ModalType.ERROR, title, message });

export const showCacheCreateModal = (opts: Omit<CreateCacheEntryModalState, "type">) =>
  setAppStateStore("modal", { type: ModalType.CREATE_CACHE_ENTRY, ...opts });

export const showCacheWordReplacerModal = (opts: Omit<CacheWordReplacerModalState, "type">) =>
  setAppStateStore("modal", { type: ModalType.WORD_REPLACER, ...opts });

export const showPlaceholderTipModal = () =>
  setAppStateStore("modal", { type: ModalType.PLACEHOLDER_TIP });

export const showTranslatorModeStartModal = (opts: Omit<TranslatorModeStartModalState, "type">) =>
  setAppStateStore("modal", { type: ModalType.TRANSLATOR_MODE_START, ...opts });