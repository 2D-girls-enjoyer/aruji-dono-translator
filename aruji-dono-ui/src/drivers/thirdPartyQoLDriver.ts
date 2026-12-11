import { invoke } from "@tauri-apps/api/core";
import { load, Store } from "@tauri-apps/plugin-store";

export interface UmaInstall {
   presumedPath: string
};

const hachimiPathKey = "hachimiPath";
const lunaPathKey = "lunaPath";

class ThirdPartyQoLDriver {
  private preferences!: Store;

  public async init() {
    const configPath = await invoke<string>("get_third_party_tools_pref_path");

    this.preferences = await load(configPath, {
      autoSave: false,
      defaults: {
        //Path must be the holder of game's .exe for ref bcz who knows if they change
        hachimiPath: null,
        lunaPath: null,
      },
    });


    if (!(await this.preferences.get(hachimiPathKey))) {
      await this.preferences.set(
        hachimiPathKey,
        (await invoke<{ presumedPath: string } | null>("find_uma_jp"))?.presumedPath
      );
      await this.preferences.save();
    }
  }
  
  //Path must be the holder of game's .exe for ref bcz who knows if they change
  public async cleanHachimi(path: string): Promise<string | null> {
    return await invoke("clean_hachimi", { path });   
  }

  public async cleanLuna(path: string): Promise<string | null> {
    return await invoke("clean_luna", { path });   
  }

  public async findUmaJp(): Promise<string | null> {
    return await invoke("find_uma_jp");  
  }

  public async saveHachimiPath(path: string) {
    await this.preferences.set(hachimiPathKey, path);
    await this.preferences.save();
  }

  public async saveLunaPath(path: string) {
    await this.preferences.set("lunaPath", path);
    await this.preferences.save();
  }

  public async getHachimiPath(): Promise<string> {
    return (await this.preferences.get(hachimiPathKey)) || "";
  }

  public async getLunaPath(): Promise<string> {
    return (await this.preferences.get(lunaPathKey)) || "";
  }

}

export default new ThirdPartyQoLDriver();
