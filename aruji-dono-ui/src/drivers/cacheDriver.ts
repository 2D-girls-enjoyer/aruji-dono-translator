import { invoke } from "@tauri-apps/api/core";


export interface TranslationEntry {
  jp: string;
  en: string;
  label: string | null;
}

export interface TranslationPage {
  entries: TranslationEntry[];
  total: number;
}

export type SearchColumn = "jp" | "en" | "label";

class CacheDriver {
  public cachePath!: string;

  public async init() {
    this.cachePath = await invoke<string>('get_cache_path');
  }

  public async getAvailables() {
    try {
      return await invoke<string[]>('list_caches');
    } catch (error) {
      return undefined;
    }
  }

  public async createCache(name: string): Promise<string> {
    return await invoke<string>("create_cache", { cacheName: name });
  }

  public async deleteCache(name: string): Promise<string> {
    return await invoke<string>("delete_cache", { cacheName: name });
  }

  public async connectCache(name: string): Promise<void> {
    return await invoke<void>("connect_cache", { cacheName: name });
  }

  public async getTranslations(
    page: number,
    pageSize: number,
    searchColumn: SearchColumn | null,
    searchQuery: string | null,
    sortOrder?: string
  ): Promise<TranslationPage> {
    return await invoke<TranslationPage>("get_translations", {
      page,
      pageSize,
      searchColumn,
      searchQuery,
      sortOrder: sortOrder || "asc",
    });
  }

  public async getDataVersion(): Promise<number> {
    return await invoke<number>("get_data_version");
  }

  public async updateTranslation(
    originalJp: string,
    jp: string,
    en: string,
    label: string | null,
  ): Promise<void> {
    return await invoke<void>("update_translation", {
      originalJp,
      jp,
      en,
      label,
    });
  }

  public async addTranslation(jp: string, en: string, label: string | null): Promise<void> {
    return await invoke<void>("add_translation", { jp, en, label });
  }

  public async wordReplacer(search: string, replace: string, column: string): Promise<number> {
    return await invoke<number>("word_replacer", { search, replace, column });
  }
  
  public async deleteTranslation(jp: string): Promise<void> {
    return await invoke<void>("delete_translation", { jp });
  }
}

export default new CacheDriver;