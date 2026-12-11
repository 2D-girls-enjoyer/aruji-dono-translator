import { type Component } from "solid-js";
import Headerbar from "../../components/commom/Headerbar";
import CacheEditDialog from "./dialogs/cache-edit-dialog/CacheEditDialog";

const CachePage: Component = () => {
  return (
    <>
      <Headerbar title="Cache" />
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
        <CacheEditDialog />
      </div>
    </>
  );
};

export default CachePage;