import { Component } from "solid-js";

const SectionDivider: Component = () => (
  <div
    class="h-[1px] my-1"
    style={{ background: "linear-gradient(90deg, transparent, rgba(201,168,76,0.18) 30%, rgba(201,168,76,0.18) 70%, transparent)" }}
  />
);

export default SectionDivider;