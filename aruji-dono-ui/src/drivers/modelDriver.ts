import { invoke } from "@tauri-apps/api/core";

class ModelDriver {
  public async getAvailables() {
    try {
      return await invoke<string[]>('list_models');
    } catch (error) {
      return undefined;
    }
  }

  public async delete(fileName: string) {
    try {
      return await invoke<string[]>('delete_model', { fileName });
    } catch (error) {
      return undefined;
    }
  }
}

export default new ModelDriver();