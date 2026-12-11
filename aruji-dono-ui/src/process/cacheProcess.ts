import cacheDriver, { SearchColumn, TranslationEntry, TranslationPage } from "../drivers/cacheDriver";
import { MATTE_KUDASAI } from "../shared/messages";
import { toErrorMessage } from "../shared/parsers";
import { closeModal, showErrorModal, showLoadingModal } from "../store/appStateStore";
import { addCacheToStore, removeCacheFromStore, serverStore } from "../store/serverStore";

export interface FetchPageParams {
  page: number;
  pageSize: number;
  searchColumn: SearchColumn | null;
  searchQuery: string | null;
  sortOrder?: string
}

export interface SaveTranslationParams {
  originalJp: string;
  jp: string;
  en: string;
  label: string;
}

class CacheProcess {
  public async connect(cacheName: string): Promise<void> {
    try {
      await cacheDriver.connectCache(cacheName);
    } catch (e) {
      showErrorModal(toErrorMessage(e), `Error while connecting to ${cacheName} cache`);
    }
  }

  public async fetchPage(params: FetchPageParams): Promise<TranslationPage | void> {
    showLoadingModal("Searching caches", MATTE_KUDASAI);

    const page = Math.max(1, Math.floor(params.page));
    const pageSize = Math.max(1, Math.floor(params.pageSize));
    const query = params.searchQuery?.trim();
    const hasQuery = !!query && query.length > 0;

    try {
      const result = await cacheDriver.getTranslations(
        page,
        pageSize,
        hasQuery ? params.searchColumn : null,
        hasQuery ? query! : null,
        params.sortOrder,
      );
      closeModal();
     
      return result;
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Failed on searching caches");
      return;
    }
  }

  public totalPages(total: number, pageSize: number): number {
    if (pageSize <= 0) return 1;
    return Math.max(1, Math.ceil(total / pageSize));
  }

  public clampPage(page: number, totalPages: number): number {
    return Math.min(Math.max(1, Math.floor(page)), totalPages);
  }

  public async saveTranslation(params: SaveTranslationParams): Promise<TranslationEntry | void> {
    const jp = params.jp.trim();
    const en = params.en.trim();
    const label = params.label.trim();

    if (jp.length === 0) {
      showErrorModal("", "Japanese text cannot be empty");
      return;
    }

    if (en.length === 0) {
      showErrorModal("", "Translation text cannot be empty")
      return;
    }

    await cacheDriver.updateTranslation(
      params.originalJp,
      jp,
      en,
      label.length > 0 ? label : null,
    );

    return { jp, en, label: label.length > 0 ? label : null };
  }

  public async deleteTranslation(jp: string): Promise<boolean> {
    try {
      await cacheDriver.deleteTranslation(jp);
      return true;
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Failed to delete translation");
      return false;
    }
  }

  public async addTranslation(jp: string, en: string, label: string): Promise<boolean | void> {  
    try {
      await cacheDriver.addTranslation(jp, en, label.length > 0 ? label : null);
      return true;
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Failed to add translation");
    }
  }

  public async wordReplacer(search: string, replace: string, column: string): Promise<boolean | void> {  
    showLoadingModal("Replacing words", MATTE_KUDASAI);

    try {
      await cacheDriver.wordReplacer(search, replace, column);
      closeModal();
      return true;
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Failed to add translation");
    }
  }

  public entryToEditFields(entry: TranslationEntry): { jp: string; en: string; label: string } {
    return { jp: entry.jp, en: entry.en, label: entry.label ?? "" };
  }

  public async getDataVersion() {
    try {
      return cacheDriver.getDataVersion();
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Failed to connect to cache");
    }
  }

  public async createCache(name: string): Promise<void> {
    showLoadingModal("Creating cache", MATTE_KUDASAI);

    try {
      await cacheDriver.createCache(name.trim());
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Failed to create cache. It may already exist");
      return;
    }

    addCacheToStore(name);
    closeModal();
  }

  public async deleteCache(name: string): Promise<void> {
    if (name === serverStore.cache) {
      showErrorModal(
        `Server is using the <${name}> cache. Change the cache usage or turn off server to delete`,
        "Cache is in use",
      );
      return;
    }

    try {
      await cacheDriver.deleteCache(name);
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Failed to delete cache");
      return;
    }

    removeCacheFromStore(name);
  }
}

export default new CacheProcess;