import { Component, createSignal } from "solid-js";
import Modal from "./Modal";
import PortField, { isValidPort } from "../commom/Portfield";
import serverDriver from "../../drivers/serverDriver";


interface TranslatorModePortModalProps {
  title?: string;
  message?: string;
  confirmLabel?: string;
  onConfirm: (port: string) => void;
  onCancel: () => void;
}

const TranslatorModePortModal: Component<TranslatorModePortModalProps> = (props) => {
  const [port, setPort] = createSignal("");
  const valid = () => isValidPort(port());

  const submit = () => {
    if (!valid()) return;
    props.onConfirm(port());
  };

  return (
    <Modal
      open
      icon="i-mdi-server-network"
      title={props.title ?? "Choose a server port"}
      onClose={props.onCancel}
      actions={[
        { label: "Cancel", variant: "ghost", onClick: props.onCancel },
        {
          label: props.confirmLabel ?? "Start",
          variant: "primary",
          disabled: !valid(),
          onClick: submit,
        },
      ]}
    >
      <p class="mb-3">
        {props.message ?? "The server is offline. Pick the port it should start on."}
      </p>
      <PortField value={port} onChange={setPort} lastPort={serverDriver.port} />
    </Modal>
  );
};

export default TranslatorModePortModal;