import { Component } from "solid-js";
import Headerbar from "../../components/commom/Headerbar";
import TranslatorStudioDialog from "./dialogs/translator-studio-dialog/TranslatorStudioDialog";

const TranslatorStudioPage: Component = () => {
  return (
    <>
      <Headerbar title="Translator Studio" />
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
        <TranslatorStudioDialog />
      </div>
    </>
  );
}

export default TranslatorStudioPage;