import { Show, type Component } from "solid-js";
import {
  appStateStore,
  closeModal,
  ModalType,
  type ConfirmModalState,
  type ErrorModalState,
  type LoadingModalState,
  type CreateCacheEntryModalState,
  CacheWordReplacerModalState,
  TranslatorModeStartModalState,
} from "../../store/appStateStore";
import Modal from "./Modal";
import CacheCreateModal from "./CacheCreateModal";
import CacheWordReplacerModal from "./CacheWordReplacerModal";
import PlaceholderTipModal from "./PlaceholderTipModal";
import TranslatorModePortModal from "./TranslatorModePortModal";

const ModalManager: Component = () => {
  const modal = () => appStateStore.modal;

  return (
    <>
      <Show when={modal().type === ModalType.LOADING && (modal() as LoadingModalState)}>
        {(m) => (
          <Modal
            open
            loading
            closable={false}
            title={m().title ?? "Loading"}
            message={m().message}
          />
        )}
      </Show>

      <Show when={modal().type === ModalType.CONFIRM && (modal() as ConfirmModalState)}>
        {(m) => (
          <Modal
            open
            danger={m().danger}
            icon={m().danger ? "i-mdi-alert" : "i-mdi-help-circle-outline"}
            title={m().title}
            message={m().message}
            onClose={() => {
              m().onCancel?.();
              closeModal();
            }}
            actions={[
              {
                label: m().cancelLabel ?? "Cancel",
                variant: "ghost",
                onClick: () => {
                  m().onCancel?.();
                  closeModal();
                },
              },
              {
                label: m().confirmLabel ?? "Confirm",
                variant: m().danger ? "danger" : "primary",
                onClick: () => {
                  m().onConfirm();
                  closeModal();
                },
              },
            ]}
          />
        )}
      </Show>

      <Show when={modal().type === ModalType.ERROR && (modal() as ErrorModalState)}>
        {(m) => (
          <Modal
            open
            danger
            icon="i-mdi-alert-circle-outline"
            title={m().title ?? "Something went wrong"}
            message={m().message}
            onClose={closeModal}
            actions={[{ label: "Close", variant: "ghost", onClick: closeModal }]}
          />
        )}
      </Show>

      <Show
        when={
          modal().type === ModalType.CREATE_CACHE_ENTRY && (modal() as CreateCacheEntryModalState)
        }
      >
        {(m) => (
          <CacheCreateModal
            onCreate={(entry) => {
              m().onCreate(entry);
              closeModal();
            }}
            onCancel={() => {
              m().onCancel?.();
              closeModal();
            }}
          />
        )}
      </Show>

      <Show
        when={
          modal().type === ModalType.WORD_REPLACER && (modal() as CacheWordReplacerModalState)
        }
      >
        {(m) => (
          <CacheWordReplacerModal
            onReplace={(entry) => {
              m().onReplace(entry);
              closeModal();
            }}
            onCancel={() => {
              m().onCancel?.();
              closeModal();
            }}
          />
        )}
      </Show>
      
      <Show when={modal().type === ModalType.PLACEHOLDER_TIP}>
        <PlaceholderTipModal />
      </Show>

      <Show
        when={
          modal().type === ModalType.TRANSLATOR_MODE_START &&
          (modal() as TranslatorModeStartModalState)
        }
      >
        {(m) => (
          <TranslatorModePortModal
            onConfirm={(port) => {
              m().onConfirm(port);
            }}
            onCancel={() => {
              m().onCancel?.();
              closeModal();
            }}
          />
        )}
      </Show>
    </>
  );
};

export default ModalManager;