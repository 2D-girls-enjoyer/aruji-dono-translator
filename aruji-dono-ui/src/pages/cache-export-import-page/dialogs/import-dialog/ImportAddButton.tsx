import { Component } from "solid-js";
import SimpleButton from "../../../../components/commom/SimpleButton";

interface ImportAddButtonProps {
  textSize: string;
  onClick: () => void;
}

const ImportAddButton: Component<ImportAddButtonProps> = (props) => {
  return (
    <div class="w-full h-[2.5rem] shrink-0">
      <SimpleButton
        onClick={props.onClick}
        borderColor="var(--gold-line)"
        color="var(--bg-card)"
        textColor="var(--gold)"
        cursor="pointer"
        textSize={props.textSize}
      >
        <span class="i-ph-plus inline-block" />
      </SimpleButton>
    </div>
  );
};

export default ImportAddButton;