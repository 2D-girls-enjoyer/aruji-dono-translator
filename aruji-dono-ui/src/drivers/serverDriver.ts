import { invoke } from "@tauri-apps/api/core";
import { load, Store } from "@tauri-apps/plugin-store";

export enum ServerSpecialMode {
  TRANSLATOR_MODE = "TRANSLATOR_MODE",
  DEFAULT_MODE = "DEFAULT_MODE",
  CACHE_ONLY_MODE = "CACHE_ONLY_MODE",
}

export interface ServerError extends Error {
  isServerInternal: boolean;
  description?: string;
}

export interface ServerApiError {
  error: string;
}

export interface ServerStatus {
  status?: string;
  model?: string;
  cache?: string;
  specialMode?: ServerSpecialMode;
  lineSizeThreshold?: number
}

export interface LoadModelRequest {
  preConfig?: string;
  balance?: string;
  cachePath?: string;
  cacheName?: string;
  lineSizeThreshold?: number;
}

export interface CacheOnlyModeRequest {
  cachePath?: string;
  cacheName?: string;
  lineSizeThreshold?: number;
}

export interface TranslatorModeRequest {
  cachePath?: string;
  cacheName?: string;
}

export interface TranslationEntryAttempt {
  jp: string;
  translation: string;
  label: string | null;
  from_cache: boolean;
  using_cache?: boolean;
}

export interface TranslatorModeRecentTranslations {
  tranlations: TranslationEntryAttempt[];
}

export interface TranslatorModePlaceholderRequest {
  translationPlaceholder?: string
  labelPlaceholder?: string,
}

export interface TranslatorModePlaceholderResponse {
  translationPlaceholder: string
  labelPlaceholder?: string,
}

function createServerError(
  message: string, 
  isServerInternal: boolean,
  description?: string
): ServerError {
  const error = new Error(message) as ServerError;
  error.isServerInternal = isServerInternal;
  error.description = description;

  return error;
}

class ServerDriver {
  public port?: string;
  private preferences!: Store;
  private serverAddress!: string;

  // ---------- public API ----------

  public async init() {
    const configPath = await invoke<string>("get_server_pref_path");

    this.preferences = await load(configPath, {
      autoSave: false,
      defaults: { port: "14366" },
    });

    this.port = await this.preferences.get("port");
    this.serverAddress = `http://localhost:${this.port}`;
  }

  public async getServerStatus(): Promise<ServerStatus | undefined> {
    try {
      const response = await this.fetchOk("/daijobu");
      return response.json() as ServerStatus;
    } catch {
      return undefined;
    }
  }

  public async getTranslatorModeRecentTranslations(): Promise<TranslationEntryAttempt[]> {
    try {
      const response = await this.fetchOk("/translator-mode/translations");
      const data = (await response.json()) as TranslatorModeRecentTranslations;
      return data.tranlations;
    } catch (e) {
      throw createServerError(
        e instanceof Error ? e.message : String(e),
        false,
      );
    }
  }

  public async getTranslatorPlaceholder(): Promise<TranslatorModePlaceholderResponse> {
    try {
      const response = await this.fetchOk("/translator-mode/placeholders");
      return (await response.json()) as TranslatorModePlaceholderResponse;
    } catch (e) {
      throw createServerError(
        e instanceof Error ? e.message : String(e),
        false,
      );
    }
  }

  public async getDefaultModeRecentTranslations(): Promise<TranslationEntryAttempt[]> {
    try {
      const response = await this.fetchOk("/default-mode/translations");
      const data = (await response.json()) as TranslatorModeRecentTranslations;
      return data.tranlations;
    } catch (e) {
      throw createServerError(
        e instanceof Error ? e.message : String(e),
        false,
      );
    }
  }

  public async loadModel(request: LoadModelRequest): Promise<void> {
    return this.post("/load-model", request);
  }

  public async loadCacheOnlyMode(request: CacheOnlyModeRequest): Promise<void> {
    return this.post("/cache-only-mode/on", request);
  }

  public async loadTranslatorMode(request: TranslatorModeRequest): Promise<void> { 
    return this.post("/translator-mode/on", request);
  }

  public async setTranslatorModePlaceholder(request: TranslatorModePlaceholderRequest): Promise<void> {
    return this.post("/translator-mode/placeholders", request);
  }

  public async clearTranslatorPlaceholder() {
    return this.post("/translator-mode/placeholders/clear");
  }

  public async clearTranslatorRecentTranslations() {
    return this.post("/translator-mode/translations/clear");
  }

  public async setLineBreaker(threshold: number) {
    return this.post("/line-breaker", threshold);
  }

  

  public setServerAddress(port: string) {
    this.serverAddress = `http://localhost:${port}`;
  }

  public async startServer(port: string = "14366") {
    try {
      await invoke("start_server", { port });
    } catch (e) {
      throw new Error(`Failed to start server: ${e}`);
    }
    await this.preferences.set("port", port);
    await this.preferences.save();
    this.port = port;
    this.setServerAddress(port);
  }

  public async turnOffServer() {
    await fetch(`${this.serverAddress}/owari-da`, {
      method: "POST",
    });
  }

  // ---------- internal helpers ----------

  private async fetchOk(path: string, init?: RequestInit): Promise<Response> {
    const response = await fetch(`${this.serverAddress}${path}`, init);

    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as ServerApiError;
      throw createServerError(body.error, response.status >= 500);
    }

    return response;
  }

  private async post(path: string, payload?: unknown): Promise<void> {
    try {
      await this.fetchOk(path, {
        method: "POST",
        ...(payload !== undefined && { body: JSON.stringify(payload) }),
      });
    } catch (error) {
      if ((error as ServerError).isServerInternal !== undefined) throw error;
  
      throw createServerError(
        error instanceof Error ? error.message : String(error),
        false,
      );
    }
  }
}

export default new ServerDriver();