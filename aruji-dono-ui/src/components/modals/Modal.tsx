import { type Component, type JSX, Show, For, createSignal } from "solid-js";
import { Portal } from "solid-js/web";
import SimpleButton from "../commom/SimpleButton";
import SectionDivider from "../commom/SectionDivider";
type ActionVariant = "primary" | "danger" | "ghost";

interface ModalAction {
  label: string;
  onClick: () => void;
  variant?: ActionVariant;
  icon?: string; // unocss icon class, e.g. "i-mdi-cog"
  disabled?: boolean;
}

interface ModalProps {
  open: boolean;
  title: string;
  message?: string;
  icon?: string;
  loading?: boolean;
  danger?: boolean;
  actions?: ModalAction[];
  closable?: boolean;
  blockInteraction?: boolean;
  onClose?: () => void;
  children?: JSX.Element;
}

const variantStyle = (variant: ActionVariant = "primary", hover: boolean) => {
  switch (variant) {
    case "danger":
      return {
        color: hover ? "var(--border-red-danger)" : "var(--bg-red-danger)",
        borderColor: "var(--border-red-danger)",
        textColor: "var(--text-red-danger)",
      };
    case "ghost":
      return {
        color: hover ? "var(--gold-glow)" : "transparent",
        borderColor: "var(--gold-dim)",
        textColor: "var(--gold)",
      };
    case "primary":
    default:
      return {
        color: hover ? "var(--gold-dim)" : "var(--gold)",
        borderColor: "var(--gold)",
        textColor: "var(--text-darkened)",
      };
  }
};

const ModalActionButton: Component<{ action: ModalAction }> = (props) => {
  const [hover, setHover] = createSignal(false);
  const style = () => variantStyle(props.action.variant, hover());

  return (
    <div class="h-8 w-fit">
      <SimpleButton
        color={style().color}
        borderColor={style().borderColor}
        textColor={style().textColor}
        textSize="0.875rem"
        disabled={props.action.disabled}
        cursor={props.action.disabled ? "not-allowed" : "pointer"}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onClick={props.action.onClick}
      >
        <Show when={props.action.icon}>
          <div class={`${props.action.icon} h-4 w-4`} />
        </Show>
        {props.action.label}
      </SimpleButton>
    </div>
  );
};

const Modal: Component<ModalProps> = (props) => {
  const closable = () => (props.closable ?? true) && !props.loading;
  const blocking = () => props.blockInteraction ?? true;

  return (
    <Show when={props.open}>
      <Portal>
        <div
          class={`fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-[0.125rem] ${
            blocking() ? "pointer-events-auto" : "pointer-events-none"
          }`}
          onClick={() => closable() && props.onClose?.()}
        >
          <div
            class="pointer-events-auto min-w-[21.25rem] max-w-[27.5rem] rounded-lg border border-[var(--gold-line)] bg-[var(--bg-card)] p-5 shadow-[0_0_1.875rem_var(--gold-glow)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div class="mb-3 flex items-center gap-2">
              <Show when={props.icon && !props.loading}>
                <div
                  class={`${props.icon} h-5 w-5 ${
                    props.danger ? "text-[var(--text-red-danger)]" : "text-[var(--gold)]"
                  }`}
                />
              </Show>
              <Show when={props.loading}>
                <div class="i-mdi-loading h-5 w-5 animate-spin text-[var(--gold)]" />
              </Show>
              <h2
                class={`text-lg font-bold ${
                  props.danger ? "text-[var(--text-red-danger)]" : "text-[var(--gold)]"
                }`}
              >
                {props.title}
              </h2>
              
              <Show when={props.loading}>
                <span class="
                  i-ph-spinner-bold 
                  animate-spin 
                text-[var(--gold)]
                  w-5
                  h-5"
                ></span>
              </Show>

              <Show when={closable() && props.onClose}>
                <button
                  class="cursor-pointer i-ph-x-circle-bold p-[0.8rem] ml-auto text-[var(--text-hint)] hover:text-[var(--text)]"
                  onClick={() => props.onClose?.()}
                />
              </Show>
            </div>

            <SectionDivider />

            {/* Body */}
            <div class="py-4 text-sm text-[var(--text-muted)]">
              <Show when={props.children} fallback={<p>{props.message}</p>}>
                {props.children}
              </Show>
            </div>

            {/* Footer */}
            <Show when={props.actions && props.actions.length > 0}>
              <div class="mt-2 flex justify-end gap-2">
                <For each={props.actions}>
                  {(action) => <ModalActionButton action={action} />}
                </For>
              </div>
            </Show>
          </div>
        </div>
      </Portal>
    </Show>
  );
};

export default Modal;