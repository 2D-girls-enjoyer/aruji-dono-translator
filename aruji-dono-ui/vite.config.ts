import { defineConfig, type UserConfig } from "vite";
import solid from "vite-plugin-solid";
import UnoCSS from "unocss/vite";
import { resolve } from "path";

const isDebug = !!process.env.TAURI_ENV_DEBUG;
const isWindows = process.env.TAURI_ENV_PLATFORM === "windows";

export default defineConfig({
  plugins: [
    UnoCSS({
      configFile: resolve(import.meta.dirname, 'uno.config.ts'),
    }),
    solid(),
  ],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
  build: {
    target: isWindows ? "chrome105" : "safari16",
    minify: isDebug ? false : "esbuild",
    cssMinify: isDebug ? false : "lightningcss",
    sourcemap: isDebug,
    assetsInlineLimit: 4096,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes("/src/process/appProcess") ||
            id.includes("/src/drivers/serverDriver") ||
            id.includes("/src/drivers/cacheDriver") ||
            id.includes("/src/drivers/modelDriver") ||
            id.includes("/src/drivers/dowloadDriver") ||
            id.includes("/src/store/")
          ) {
            return "app-core";
          }
        },
      },    
      treeshake: {
        moduleSideEffects: (id) => 
          id.endsWith(".css") || 
          id.includes("virtual:uno") || 
          id.includes("iconify") ||
          id.includes("@iconify-json"),
      },
    },
  },
} satisfies UserConfig);