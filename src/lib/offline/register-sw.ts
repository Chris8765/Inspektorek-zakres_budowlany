import normalFont from "@/assets/Times.ttf.asset.json";
import boldFont from "@/assets/Timesbd.ttf.asset.json";
import boldItalicFont from "@/assets/Timesbi.ttf.asset.json";
import italicFont from "@/assets/Timesi.ttf.asset.json";
import logo from "@/assets/logo_1.jpg.asset.json";

const SW_URL = "/sw.js";
const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const LOVABLE_HOSTS = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];

function isUnder(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

/** Offline support runs only on the published app, never in previews, drafts or the editor. */
function refused(): boolean {
  if (!import.meta.env.PROD) return true;
  if (window.self !== window.top) return true;
  if (new URLSearchParams(window.location.search).get("sw") === "off") return true;
  const host = window.location.hostname.toLowerCase();
  const label = host.split(".")[0] ?? "";
  if (LOVABLE_HOSTS.some((d) => host.endsWith(d))) {
    if (PREVIEW_LABEL.test(label)) return true;
    if (/^project--.+-dev$/.test(label)) return true;
  }
  return (
    isUnder(host, "lovableproject.com") ||
    isUnder(host, "lovableproject-dev.com") ||
    isUnder(host, "beta.lovable.dev")
  );
}

async function unregisterAppWorkers(): Promise<void> {
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.all(
    regs
      .filter((r) => [r.active, r.waiting, r.installing].some((w) => w && new URL(w.scriptURL).pathname === SW_URL))
      .map((r) => r.unregister()),
  );
}

async function keep(cacheName: string, urls: string[], refresh = false): Promise<void> {
  const cache = await caches.open(cacheName);
  await Promise.all(
    urls.map(async (url) => {
      if (!refresh && (await cache.match(url))) return;
      const res = await fetch(url, { credentials: "same-origin", cache: "no-store" });
      // A redirected response cannot answer a page load later, so it is not worth keeping.
      if (res.ok && !res.redirected) await cache.put(url, res);
      else if (refresh && (res.redirected || res.status === 404)) await cache.delete(url);
    }),
  );
}

const VERSION_KEY = "inspektorek.pages-version";
const pagesCache = () => `workbox-runtime-${window.location.origin}/`;
let active = false;
const saving = new Set<string>();

/**
 * Saves the page the inspector is on, so it reopens without a connection. Pages reached by a tap
 * inside the app never pass through the worker, so nothing else would save them.
 */
export async function keepCurrentPage(): Promise<void> {
  if (!active || navigator.onLine === false) return;
  const url = window.location.pathname + window.location.search;
  if (saving.has(url)) return;
  saving.add(url);
  try {
    await keep(pagesCache(), [url], true);
  } catch {
    // No connection after all; the copy saved earlier stays.
  } finally {
    saving.delete(url);
  }
}

/** Saved pages point at the files of the version they were saved with; a new version needs new copies. */
async function refreshPagesAfterUpdate(): Promise<void> {
  const version =
    document.querySelector<HTMLLinkElement>('link[rel="modulepreload"][href*="/assets/index-"]')?.getAttribute("href") ?? "";
  if (version && window.localStorage.getItem(VERSION_KEY) === version) return;
  const cache = await caches.open(pagesCache());
  for (const request of await cache.keys()) {
    const url = new URL(request.url);
    await keep(pagesCache(), [url.pathname + url.search], true);
  }
  if (version) window.localStorage.setItem(VERSION_KEY, version);
}

/** Removes the saved pages of a signed-out user; the start page stays. */
export async function forgetSavedPages(): Promise<void> {
  if (typeof window === "undefined" || !("caches" in window)) return;
  try {
    const cache = await caches.open(pagesCache());
    for (const request of await cache.keys()) {
      if (new URL(request.url).pathname !== "/") await cache.delete(request);
    }
  } catch {
    // Nothing saved.
  }
}

export async function registerOfflineWorker(): Promise<void> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    if (refused()) {
      await unregisterAppWorkers();
      return;
    }
    await navigator.serviceWorker.register(SW_URL);
    if (!("caches" in window)) return;
    active = true;
    // The worker saves only pages loaded after it took control; add this one and the start page.
    await keep(pagesCache(), ["/"]);
    await keepCurrentPage();
    await keep("app-media", [logo.url, normalFont.url, boldFont.url, italicFont.url, boldItalicFont.url]);
    await refreshPagesAfterUpdate();
  } catch {
    // Offline support is an extra; the app works without it.
  }
}
