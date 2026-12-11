import { createSignal, ParentComponent, Show } from "solid-js";
import SimpleButton from "../commom/SimpleButton";


interface DialogProps {
  title: string;
  description?: string;
  onBack?: () => void;
}

const Dialog: ParentComponent<DialogProps> = (props) => {
  const [hovered, setHovered] = createSignal(false);

  const borderColor = () => {
    return hovered() ? "var(--gold)" : "var(--gold-line)";
  };
  
  const bgColor = () => {
    return hovered() ? "var(--gold-glow)": "transparent";
  };

  const backBtn = () => {
    setHovered(false);
    props.onBack?.();
  }

  return (
    <div
      class="
      bg-[var(--bg-card)] 
      border 
      border-[var(--gold-line)]
      rounded-2xl
      py-5
      px-5
      flex 
      flex-col 
      gap-3.5
      max-w-6xl
      w-full"
    >
      <div class="flex items-center gap-3">
        <Show when={props.onBack}>
          <div class="w-8 h-8 shrink-0 mt-0.5">
            <SimpleButton
              onMouseEnter={() => setHovered(true)}
              onMouseLeave={() => setHovered(false)}
              onClick={backBtn}
              color={bgColor()}
              borderColor={borderColor()}
              textColor="var(--gold)"
              cursor="pointer"
              textSize="1rem"
            >
              <div class="i-ph-arrow-left-bold w-5 h-5"></div>
            </SimpleButton>
          </div>
        </Show>
        <div>
          <h2
            class="
            text-[1.1rem]
            font-normal 
            text-[var(--text)] 
            tracking-normal
            leading-tight
            mb-1"
          >
            {props.title}
          </h2>
          <Show when={props.description}>
            <p
              class="
              text-[0.9rem]
              font-light
              text-[var(--text-hint)] 
              tracking-wider"
            >
              {props.description}
            </p>
          </Show>
        </div>
      </div>
      {props.children}
    </div>
  );
};

export default Dialog;