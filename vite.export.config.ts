import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";
import { offlinePlugin } from "./pwa.config";
import type { VitePluginPWAAPI } from "vite-plugin-pwa";

function exportOfflinePlugins() {
  const plugins = offlinePlugin();
  const api = plugins.find((plugin) => plugin.name === "vite-plugin-pwa")?.api as VitePluginPWAAPI | undefined;
  if (!api) throw new Error("Brak generatora PWA");
  // Nitro musi poznać ostateczny rozmiar sw.js. closeBundle uruchamia się również
  // po pakowaniu serwera i wtedy zmieniałby już zapisane nagłówki pliku.
  return [
    ...plugins.map((plugin) => {
      if (plugin.name !== "vite-plugin-pwa:build") return plugin;
      const { closeBundle: _closeBundle, ...rest } = plugin;
      return rest;
    }),
    {
      name: "export-pwa-before-nitro",
      applyToEnvironment: (environment: { name: string }) => environment.name === "nitro",
      async buildStart() { await api.generateSW(); },
    },
  ];
}

// Konfiguracja poza Lovable: bez wtyczek podglądu, proxy i automatycznych ustawień platformy.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const target = process.env["DEPLOY_TARGET"] === "cloudflare" ? "cloudflare-module" : "node-server";
  return {
    plugins: [
      tsconfigPaths(),
      tanstackStart({ server: { entry: "server" } }),
      react(),
      tailwindcss(),
      nitro({
        preset: target,
        output: { dir: "dist", publicDir: "dist/client", serverDir: "dist/server" },
        ...(target === "cloudflare-module" ? { cloudflare: { nodeCompat: true, deployConfig: true } } : {}),
      }),
      exportOfflinePlugins(),
    ],
    define: Object.fromEntries(Object.entries(env).map(([key, value]) => [`import.meta.env.${key}`, JSON.stringify(value)])),
  };
});
