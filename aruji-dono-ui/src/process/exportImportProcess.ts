import compressDecompressDriver from "../drivers/compressDecompressDriver";
import { toErrorMessage } from "../shared/parsers";
import { showErrorModal } from "../store/appStateStore";
import { addCacheToStore } from "../store/serverStore";

class ExportImportProcess {
  public async init() {
    await compressDecompressDriver.init();
  }

  public async exportCache(cacheNames: string[], outputDir: string) {
    try {
      await compressDecompressDriver.compressCaches(cacheNames, outputDir);
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Error while exporting");
    }
  }

  public async importCache(archives: string[]) {
    try {
      const outcome = await compressDecompressDriver.decompressCaches(archives);
  
      if (outcome.kind === "cancelled") return;
      
      for (const path of [...outcome.archives].reverse()) {
        const folderName = path.split("/").filter(Boolean).pop();
        if (folderName) addCacheToStore(folderName);
      }
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Error while importing");
    }
  }

  public async cancelCompression() {
    try {
      await compressDecompressDriver.cancelCompression
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Error while canceling");
    }
  }
  public async cancelDecompression() {
    try {
      await compressDecompressDriver.cancelDecompression
    } catch (e) {
      showErrorModal(toErrorMessage(e), "Error while canceling");
    }
  }
}

export default new ExportImportProcess;