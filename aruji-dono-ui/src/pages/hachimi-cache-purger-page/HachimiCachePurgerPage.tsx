import { Component } from "solid-js";
import Headerbar from "../../components/commom/Headerbar";
import HachimiCachePurgerDialog from "./dialogs/hachimi-cache-purger-dialog/HachimiCachePurgerDialog";

const HachimiCachePurgerPage: Component = () => {
  return (
    <>
      <Headerbar title="Hachimi's Cache Purger" />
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
        <HachimiCachePurgerDialog />
      </div>
    </>
  );
};

export default HachimiCachePurgerPage;