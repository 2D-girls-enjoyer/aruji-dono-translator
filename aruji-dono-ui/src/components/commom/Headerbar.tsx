import { Component } from "solid-js";

interface Props {
  title: string;
}
const Headerbar: Component<Props> = (props) => {
  return (
    <div style="display:flex;height:48px;flex-shrink:0;align-items:center;gap:10px;background:var(--bg-panel);border-bottom:0.5px solid var(--gold-line);padding:0 20px">
      <span class="flex-1 font-900 text-xl text-[--text]">{props.title}</span>
    </div>
  )
}

export default Headerbar;