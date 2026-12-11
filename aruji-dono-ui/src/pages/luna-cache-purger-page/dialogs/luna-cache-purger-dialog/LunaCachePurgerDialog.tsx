import { Component, createSignal, onMount } from "solid-js";
import Dialog from "../../../../components/commom/Dialog";
import ClearThirdPartyCacheWarning from "../../../../components/commom/ClearThirdPartyCacheWarning";
import ExeFolderPicker from "../../../../components/commom/ExeFolderPicker";
import { basename } from "@tauri-apps/api/path";
import { showErrorModal } from "../../../../store/appStateStore";
import appProcess from "../../../../process/appProcess";
import SimpleButton from "../../../../components/commom/SimpleButton";

const LunaCachePurgerDialog: Component = () => {
  const [folderPath, setFolderPath] = createSignal("");

  const handleFolderChange = async (folder: string, exePath: string) => {
    const fileName = await basename(exePath);

    if (!fileName.toLowerCase().endsWith(".exe")) {
      showErrorModal(
        "Pick the LunaTranslator.exe where you installed",
        "The selected file is not LunaTranslator.exe"
      );

      return;
    }
  
    await appProcess.saveLunaPath(folder);
    setFolderPath(folder);
  };

  const handleClearCache = async () => {
    await appProcess.cleanLuna(folderPath());
  };

  onMount(async () => {
    setFolderPath(await appProcess.getLunaPath());
  });

  return (
    <Dialog title="Clear LunaTranslator's cache to apply changes on your cache">
      <div class="flex flex-col gap-5">
        <p class="m-0 text-sm" style={{ color: "var(--text-muted)" }}>
          {"Confirm if the following path/folder holds the LunaTranslator.exe"}
        </p>

        <ExeFolderPicker
          initialPath={folderPath()} 
          onChange={handleFolderChange} 
          label="Folder path containing LunaTranslator.exe"
          dialogTitle="Select the LunaTranslator.exe"
        />

        <div class="flex justify-center">
          <div class="w-64 h-12">
            <SimpleButton
              onClick={handleClearCache}
              color="var(--border-red-danger)"
              borderColor="var(--text-red-danger)"
              textColor="var(--text)"
              cursor="pointer"
              textSize="0.875rem"
            >
              CLEAR LUNA TRANSLATOR CACHE
            </SimpleButton>
          </div>
        </div>


        <ClearThirdPartyCacheWarning
          whatTitle="What is this?"
          whatContent="This is an easy way to clear the LunaTranslator own cache that contains previous translations from <aruji-dono> or other translators sent to LunaTranslator from gpt-like llm"
          whyTitle="Why clear LunaTranslator cache?"
          whyContent="Simple. The AI will make mistakes and you'll probably want to improve and fix the <aruji-dono> cache, right? Or let's say a human translator improved the cache they sent you and you want it to show in game. Because of LunaTranslator's own cache, even if you restart the game, the change won't appear, since it already stored whatever <aruji-dono> or another translator sent to it."
        />
      </div>
    </Dialog>
  );
}

export default LunaCachePurgerDialog