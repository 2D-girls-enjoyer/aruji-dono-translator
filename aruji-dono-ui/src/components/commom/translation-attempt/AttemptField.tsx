import { Component } from "solid-js";

interface AttemptFieldProps {
  name: string;
  value: string;
}

const AttemptField: Component<AttemptFieldProps> = (props) => (
  <div class="break-words">
    <span class="text-[var(--gold)]">{props.name}: </span>
    <span class="text-[var(--text)]">{props.value}</span>
  </div>
);

export default AttemptField;