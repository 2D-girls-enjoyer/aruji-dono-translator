import { Component } from "solid-js";
import Headerbar from "../../components/commom/Headerbar";
import MonitorDialog from "./dialogs/monitor-dialog/MonitorDialog";

const MonitorPage: Component = () => {
  return (
    <>
      <Headerbar title="Translation Logs" />
      <div class="
        flex-1 
        overflow-y-auto 
        p-5 
        items-center 
        flex 
        flex-col 
        gap-4 
        bg-(--bg)"
      >
        <MonitorDialog />
      </div>
    </>
  );
}

export default MonitorPage;