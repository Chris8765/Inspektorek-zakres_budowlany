import { VitePWA } from "vite-plugin-pwa";

// Jedna konfiguracja offline dla Lovable i samodzielnego hostingu.
export function offlinePlugin() {
  return VitePWA({
        registerType: "autoUpdate",
        injectRegister: null,
        filename: "sw.js",
        outDir: "dist/client",
        manifest: false,
        devOptions: { enabled: false },
        workbox: {
          navigateFallback: null,
          cleanupOutdatedCaches: true,
          globPatterns: ["**/*.{js,css,png,woff2,webmanifest}"],
          maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
          runtimeCaching: [
            {
              // Pages: network first, the saved copy when the network does not answer.
              urlPattern: ({ request, url }) =>
                request.mode === "navigate" &&
                !url.pathname.startsWith("/~oauth") &&
                !url.pathname.startsWith("/api/"),
              handler: "NetworkFirst",
              options: {
                networkTimeoutSeconds: 4,
                plugins: [
                  {
                    // A page never saved on this device: open the start page, not the browser's error.
                    handlerDidError: async () =>
                      (await caches.match("/")) ? Response.redirect("/", 302) : undefined,
                  },
                ],
              },
            },
            {
              urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith("/assets/"),
              handler: "CacheFirst",
              options: { cacheName: "app-built-assets", expiration: { maxEntries: 400 } },
            },
            {
              // Logo and document fonts.
              urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith("/__l5e/"),
              handler: "CacheFirst",
              options: { cacheName: "app-media" },
            },
          ],
        },
      });
}
