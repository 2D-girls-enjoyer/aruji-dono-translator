import { Component } from "solid-js";
import Headerbar from "../../components/commom/Headerbar";
import LunaCachePurgerDialog from "./dialogs/luna-cache-purger-dialog/LunaCachePurgerDialog";

const LunaCachePurgerPage: Component = () => {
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
        <LunaCachePurgerDialog />
      </div>
    </>
  );
};

export default LunaCachePurgerPage;