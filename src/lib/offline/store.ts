/**
 * Device storage for offline work: IndexedDB in the browser, a plain map where it is missing
 * (tests, private windows). Every key is scoped to the signed-in user, so a shared tablet never
 * shows one inspector's data to another.
 */
export type StoreName = "cache" | "queue";
const STORES: StoreName[] = ["cache", "queue"];

let userId: string | null = null;
export function setOfflineUser(id: string | null): void {
  userId = id;
}
export function offlineUser(): string | null {
  return userId;
}

const memory: Record<StoreName, Map<string, unknown>> = { cache: new Map(), queue: new Map() };
let opening: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  opening ??= new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open("inspektorek-offline", 1);
      req.onupgradeneeded = () => {
        for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return opening;
}

async function run<T>(
  store: StoreName,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<{ ok: true; value: T } | { ok: false }> {
  const db = await open();
  if (!db) return { ok: false };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve({ ok: true, value: req.result });
    tx.onerror = () => reject(tx.error ?? new Error("Błąd pamięci urządzenia"));
    tx.onabort = () => reject(tx.error ?? new Error("Brak miejsca w pamięci urządzenia"));
  });
}

const scoped = (key: string) => `${userId ?? ""}|${key}`;

export async function kvGet<T>(store: StoreName, key: string): Promise<T | undefined> {
  if (!userId) return undefined;
  const k = scoped(key);
  const r = await run<unknown>(store, "readonly", (s) => s.get(k));
  return (r.ok ? r.value : memory[store].get(k)) as T | undefined;
}

export async function kvPut(store: StoreName, key: string, value: unknown): Promise<void> {
  if (!userId) return;
  const k = scoped(key);
  const r = await run(store, "readwrite", (s) => s.put(value, k));
  if (!r.ok) memory[store].set(k, value);
}

export async function kvDel(store: StoreName, key: string): Promise<void> {
  if (!userId) return;
  const k = scoped(key);
  const r = await run(store, "readwrite", (s) => s.delete(k));
  if (!r.ok) memory[store].delete(k);
}

/** Entries whose key starts with the prefix, as [key without user scope, value]. */
export async function kvEntries<T>(store: StoreName, prefix: string): Promise<[string, T][]> {
  if (!userId) return [];
  const from = scoped(prefix);
  const cut = scoped("").length;
  const db = await open();
  if (!db) {
    return [...memory[store].entries()]
      .filter(([k]) => k.startsWith(from))
      .map(([k, v]) => [k.slice(cut), v as T]);
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readonly");
    const range = IDBKeyRange.bound(from, `${from}\uffff`);
    const keys = tx.objectStore(store).getAllKeys(range);
    const values = tx.objectStore(store).getAll(range);
    tx.oncomplete = () =>
      resolve(keys.result.map((k, n) => [String(k).slice(cut), values.result[n] as T]));
    tx.onerror = () => reject(tx.error ?? new Error("Błąd pamięci urządzenia"));
  });
}

export function clearMemoryStore(): void {
  for (const s of STORES) memory[s].clear();
}
