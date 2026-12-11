import { createSignal, Switch, Match, type Component, onMount, Show } from "solid-js";
import Sidebar from "./components/Sidebar";
import { appStateStore } from "./store/appStateStore";
import appProcess from "./process/appProcess";
import ModalManager from "./components/modals/ModalManager";
import WelcomePage from "./pages/welcome-page/WelcomePage";
import CachePage from "./pages/cache-page/CachePage";
import exportImportProcess from "./process/exportImportProcess";
import CacheSharePage from "./pages/cache-export-import-page/CacheSharePage";
import DownloadOverlay from "./components/overlays/downloads/DownloadOverlay";
import ExportImportErrorsOverlay from "./components/overlays/export-import/ExportImportErrorsOverlay";
import TranslatorStudioPage from "./pages/translator-studio-page/TranslatorStudioPage";
import MonitorPage from "./pages/monitor-page/MonitorPage";
import HachimiCachePurgerPage from "./pages/hachimi-cache-purger-page/HachimiCachePurgerPage";
import LunaCachePurgerPage from "./pages/luna-cache-purger-page/LunaCachePurgerPage";

type Page = 
"okaerinasai" | 
"cache" | 
"share" | 
"translator_studio" | 
"monitor" |
"hachimi_purger" |
"lunar_purger";

const App: Component = () => {
  const [page, setPage] = createSignal<Page>("okaerinasai");

  onMount(async () => {
    Promise.all([
      await appProcess.init(),
      await exportImportProcess.init(),
    ]);    
  });

  return (
    <div class="flex h-screen overflow-hidden bg-[var(--bg)]">
      <ModalManager />
      <DownloadOverlay />
      <ExportImportErrorsOverlay />
      <Sidebar active={page()} onNavigate={(id) => setPage(id as Page)} />
      <main class="flex flex-1 flex-col overflow-hidden select-none">
        <Show
          when={!appStateStore.isColdStarting}
          fallback={
            <div class="flex flex-1 items-center justify-center text-[var(--text)] gap-2">
              Loading 
              <span class="i-ph-spinner-bold animate-spin
                w-5
                h-5"
              ></span>
            </div>
          }
        >
          <Switch>
            <Match when={page() === "okaerinasai"}><WelcomePage /></Match>
            <Match when={page() === "cache"}><CachePage /></Match>
            <Match when={page() === "share"}><CacheSharePage /></Match>
            <Match when={page() === "translator_studio"}><TranslatorStudioPage /></Match>
            <Match when={page() === "monitor"}><MonitorPage /></Match>
            <Match when={page() === "hachimi_purger"}><HachimiCachePurgerPage /></Match>
            <Match when={page() === "lunar_purger"}><LunaCachePurgerPage /></Match>
          </Switch>
        </Show>
      </main>
    </div>
  );
};

export default App;