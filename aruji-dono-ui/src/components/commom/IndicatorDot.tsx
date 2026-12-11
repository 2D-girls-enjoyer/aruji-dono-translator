import { Component } from "solid-js"

export interface IndicatorDotProps {
  diameter: string,
  color?: string,
  boderColor?: string,
}

const IndicatorDot: Component<IndicatorDotProps> = (props) => {
  const resolvedColor = () => props.color ?? "var(--gold)";

  return (
    <div
      class= "rounded-full"
      style={{
        "background-color": resolvedColor(),
        "box-shadow": `0 0 6px ${resolvedColor()}`,
        "width": props.diameter,
        "height": props.diameter,
        ...(props?.boderColor ? {"border": props.boderColor} : {})
      }}
    />

  )
}

export default IndicatorDot;