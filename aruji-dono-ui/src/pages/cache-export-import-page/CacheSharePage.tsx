import { Component } from "solid-js";
import Headerbar from "../../components/commom/Headerbar";
import ExportDialog from "./dialogs/export-dialog/ExportDialog";
import ImportDialog from "./dialogs/import-dialog/ImportDialog";

const CacheSharePage: Component = () => {
  return (
    <>
      <Headerbar title="Export/Import cache" />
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
        <ImportDialog />
        <ExportDialog />
      </div>
    </>
  )
}

export default CacheSharePage;