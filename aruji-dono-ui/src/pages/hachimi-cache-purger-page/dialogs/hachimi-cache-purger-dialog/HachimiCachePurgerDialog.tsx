import { Component, createSignal, onMount, Show } from "solid-js";
import { basename } from "@tauri-apps/api/path";
import Dialog from "../../../../components/commom/Dialog";
import SimpleButton from "../../../../components/commom/SimpleButton";
import { showErrorModal } from "../../../../store/appStateStore";
import appProcess from "../../../../process/appProcess";
import ClearThirdPartyCacheWarning from "../../../../components/commom/ClearThirdPartyCacheWarning";
import hachimiResetTip from "../../../../images/hachimi-reset-tip-1.png";
import ExeFolderPicker from "../../../../components/commom/ExeFolderPicker";

const HachimiCachePurgerDialog: Component = () => {
  const [folderPath, setFolderPath] = createSignal("");
  const [cacheCleared, setCacheCleared] = createSignal(false);

  const handleFolderChange = async (folder: string, exePath: string) => {
    const fileName = await basename(exePath);

    if (!fileName.toLowerCase().endsWith(".exe")) {
      showErrorModal(
        "Pick the japanese Uma .exe steam or DMM ",
        "The selected file is not a uma .exe"
      );
      return;
    }
  
    await appProcess.saveHachimiPath(folder);
    setFolderPath(folder);
  };

  const handleClearCache = async () => {
    await appProcess.cleanHachimi(folderPath());
    setCacheCleared(true);
  };
  
  onMount(async () => {
    setFolderPath(await appProcess.getHachimiPath());
  });

  const ClearButton = () => (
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
          CLEAR HACHIMI CACHE
        </SimpleButton>
      </div>
    </div>
  );

  return (
    <Dialog title="Clear Hachimi's own cache so your changes may be applied">
      <div class="flex flex-col gap-5">
        <p class="m-0 text-sm" style={{ color: "var(--text-muted)" }}>
          {"Confirm if the following path/folder holds the .exe of the Uma game and <hachimi> folder"}
        </p>

        <ExeFolderPicker 
          initialPath={folderPath()} 
          onChange={handleFolderChange} 
          label="Folder path containing Uma game .exe"
          dialogTitle="Select the Uma game .exe"
        />

        <Show
          when={cacheCleared()}
          fallback={
            <>
              <ClearButton />

              <ClearThirdPartyCacheWarning
                whatTitle="What is this?"
                whatContent="This is an easy way to clear the Hachimi own cache that contains previous translations from <aruji-dono> or other translators sentto Hachimi for its auto translation."
                whyTitle="Why clear Hachimi cache?"
                whyContent="Simple. The AI will make mistakes and you'll probably want to improve and fix the <aruji-dono> cache, right? Or let's say a human translator improved the cache they sent you and you want it to show in game. Because of Hachimi's own cache, even if you restart the game the change won't appear, since it already stored whatever <aruji-dono> or another translator sent to it."
              />
            </>            
          }
        >
          <div class="flex flex-col gap-3">
            <div
              class="
                flex
                items-start
                gap-2
                rounded-lg
                border
                border-solid
                border-[var(--text-red-danger)]
                bg-[var(--border-red-danger)]
                p-2
                text-[0.77rem]
                text-[var(--text)]"
              role="alert"
            >
              <div class="flex flex-col">
                <strong class="text-[var(--text-red-danger)] text-[0.9rem]">
                  WAIT!
                </strong>
                <p class="m-0 text-[var(--text)]">
                  You might wanna run the "Hachimi first time setup" to make sure
                  Hachimi is properly functioning after clearing the cache.
                </p>
              </div>
            </div>

            <img
              src={hachimiResetTip}
              class="block mx-auto w-auto h-auto max-w-full max-h-70 rounded-lg object-contain"
            />
          </div>
        </Show>
      </div>
    </Dialog>
  );
};

export default HachimiCachePurgerDialog;