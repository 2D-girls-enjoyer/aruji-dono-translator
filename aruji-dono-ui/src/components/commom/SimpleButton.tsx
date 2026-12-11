import { JSX, ParentComponent } from "solid-js";

export interface ButtonProps {
  onClick: JSX.EventHandlerUnion<HTMLButtonElement, MouseEvent>
  onMouseEnter?: JSX.EventHandlerUnion<HTMLButtonElement, MouseEvent>
  onMouseLeave?: JSX.EventHandlerUnion<HTMLButtonElement, MouseEvent>
  color?: string;
  borderColor?: string;
  textColor?: string;
  disabled?: boolean;
  cursor?: string;
  textSize?: string
}

const SimpleButton: ParentComponent<ButtonProps> = (props) => {
  return (
    <button
      onClick={props.onClick}
      onMouseEnter={props.onMouseEnter}
      onMouseLeave={props.onMouseLeave}
      disabled={props.disabled === undefined ? false : props.disabled}
      class="
      inline-flex 
      items-center 
      justify-center
      gap-1
      px-1.5
      font-700
      rounded-lg
      border-[1.5px]
      border-solid
      tracking-[0.01em]
      w-full 
      h-full"
      style={{
        "border-color": props.borderColor,
        background: props.color,
        color: props.textColor,
        cursor: props.cursor,
        "font-size": props.textSize,
        transition: "all 0.18s ease",
      }}
    >
      {props.children}
    </button>
  )
}

export default SimpleButton;