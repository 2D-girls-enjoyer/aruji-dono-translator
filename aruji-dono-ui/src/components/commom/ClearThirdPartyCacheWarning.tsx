import { Component, JSX } from "solid-js";

interface WarningNoteProps {
  title: string;
  children: JSX.Element;
};

const WarningNote: Component<WarningNoteProps> = (props) => {
  return (
    <div
      class="
        flex
        items-start
        gap-2
        rounded-lg
        border
        border-solid
        border-[var(--gold-dim)]
        bg-[var(--gold-glow)]
        p-2
        text-[0.77rem]
        text-[var(--text)]"
      role="note"
    >
      <div class="flex flex-col">
        <strong class="text-[var(--gold)] text-[0.9rem]">{props.title}</strong>
        <p class="text-[var(--text)]">{props.children}</p>
      </div>
    </div>
  );
};

interface ClearThirdPartyCacheWarningProps {
  whatTitle: string;
  whatContent: string;
  whyTitle: string;
  whyContent: string;
}

const ClearThirdPartyCacheWarning: Component<ClearThirdPartyCacheWarningProps> = (props) => {
  return (
    <div class="flex flex-col gap-2">
      <WarningNote title={props.whatTitle}>
        {props.whatContent}
      </WarningNote>

      <WarningNote title={props.whyTitle}>
        {props.whyContent}
      </WarningNote>
    </div>
  );
};

export default ClearThirdPartyCacheWarning;