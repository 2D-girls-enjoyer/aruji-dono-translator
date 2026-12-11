import { Component, createSignal, createMemo, createEffect, onCleanup } from "solid-js";
import CacheSearchBar from "./CacheSearchBar";
import CacheTable from "./CacheTable";
import CachePagination from "./CachePagination";
import CacheEditPanel from "./CacheEditPanel";
import CacheCreateButton from "./CacheCreateButton";
import CacheReplaceWordButton from "./CacheReplaceWordButton";
import { SearchColumn, TranslationEntry } from "../../../drivers/cacheDriver";
import cacheProcess from "../../../process/cacheProcess";
import { showCacheCreateModal, showCacheWordReplacerModal } from "../../../store/appStateStore";

export interface CacheEditorProps {
  cacheName: string;
  live?: boolean;
  sortOrder?: string
}

const PAGE_SIZE = 10;

const CacheEditor: Component<CacheEditorProps> = (props) => {
  const [entries, setEntries] = createSignal<TranslationEntry[]>([]);
  const [total, setTotal] = createSignal(0);
  const [page, setPage] = createSignal(1);
  const [activeSearch, setActiveSearch] = createSignal<{ column: SearchColumn; query: string } | null>(null);
  const [selectedJp, setSelectedJp] = createSignal<string | null>(null);
  const [editJp, setEditJp] = createSignal("");
  const [editEn, setEditEn] = createSignal("");
  const [editLabel, setEditLabel] = createSignal("");

  const totalPages = createMemo(() => cacheProcess.totalPages(total(), PAGE_SIZE));

  const fetchPage = async (opts: { resetSelection?: boolean } = {}) => {
    const { resetSelection = true } = opts;
    const search = activeSearch();    
    const result = await cacheProcess.fetchPage({
      page: page(),
      pageSize: PAGE_SIZE,
      searchColumn: search?.column ?? null,
      searchQuery: search?.query ?? null,
      sortOrder: props.sortOrder
    });
  
    if (result) {
      setEntries(result.entries);
      setTotal(result.total);
      if (resetSelection) {
        setSelectedJp(null);
        setEditJp("");
        setEditEn("");
        setEditLabel("");
      }
    } else {
      setEntries([]);
    }
  };

  createEffect(() => {
    page(); activeSearch(); props.cacheName;
    fetchPage();
  });

  const handleSearch = (column: SearchColumn, query: string) => {
    setPage(1);
    setActiveSearch(query.trim().length > 0 ? { column, query } : null);
  };

  const handleClear = () => {
    setPage(1);
    setActiveSearch(null);
  }

  const handleSelectRow = (entry: TranslationEntry) => {
    setSelectedJp(entry.jp);
    const fields = cacheProcess.entryToEditFields(entry);
    setEditJp(fields.jp);
    setEditEn(fields.en);
    setEditLabel(fields.label);
  };

  const handleSave = async () => {
    const originalJp = selectedJp();
    if (!originalJp) return;
    const saved = await cacheProcess.saveTranslation({
      originalJp,
      jp: editJp(),
      en: editEn(),
      label: editLabel(),
    });
    
    if (saved) {
      setSelectedJp(saved.jp);
      await fetchPage();
    }    
  };

  const handleDelete = async () => {
    const jp = selectedJp();
    if (!jp) return;

    const success = await cacheProcess.deleteTranslation(jp);
    
    if (success) {
      setSelectedJp(null);
      setEditJp("");
      setEditEn("");
      setEditLabel("");
      await fetchPage();
    }
  };

  const handleCreate = () => {
    showCacheCreateModal({
      onCreate: async (entry: { japanese: string; translated: string; notes: string }) => {
        const created = await cacheProcess.addTranslation(entry.japanese, entry.translated, entry.notes);
        if (created) {
          await fetchPage();
        }
      },
    });
  };

  const handleWordReplace = () => {
    showCacheWordReplacerModal({
      onReplace: async (entry: { search: string, replace: string, column: string }) => {
        const replaced = await cacheProcess.wordReplacer(entry.search, entry.replace, entry.column);
        if (replaced) {
          await fetchPage();
        }
      },
    });
  };

  const watchDb = (intervalMs = 3000) => {
    let last: number | undefined;
    let busy = false;
    let disposed = false;

    const timer = setInterval(async () => {
      if (disposed || document.hidden || busy) {
        return;
      }

      busy = true;
      
      try {
        const version = await cacheProcess.getDataVersion();

        if (disposed) {
          return;
        } 

        if (last !== undefined && version !== last) {
          await fetchPage({ resetSelection: false });
        }

        last = version;
      } catch {
        last = undefined;
      } finally {
        busy = false;
      }
    }, intervalMs);

    onCleanup(() => {
      disposed = true;
      clearInterval(timer);
    });
  };

  const goToPage = (p: number) => setPage(cacheProcess.clampPage(p, totalPages()));

  if (props.live) {
    watchDb();
  }

  return (
    <div class="flex flex-col gap-3 w-full h-full min-h-0">
      <CacheSearchBar onSearch={handleSearch} onClear={handleClear} />

      <div class="h-[18rem]">
        <CacheTable entries={entries()} selectedJp={selectedJp()} onSelect={handleSelectRow} />
      </div>

      <div class="flex items-center justify-between px-1">
        <CacheCreateButton onCreate={handleCreate} />
        <CachePagination page={page()} totalPages={totalPages()} onPageChange={goToPage} />
        <CacheReplaceWordButton onCreate={handleWordReplace} />
      </div>

      <CacheEditPanel
        jp={editJp} setJp={setEditJp}
        en={editEn} setEn={setEditEn}
        label={editLabel} setLabel={setEditLabel}
        disabled={selectedJp() === null}
        onSave={handleSave}
        onDelete={handleDelete}
      />
    </div>
  );
};

export default CacheEditor;