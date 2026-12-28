import { applyOps, mergeOps, opKey, type Op } from "./queue";
import { kvDel, kvEntries, kvGet, kvPut, offlineUser } from "./store";
import type { ProtocolData } from "@/lib/protocol/types";

export type SyncStatus = "local" | "sending" | "sent";
export interface SyncState {
  status: SyncStatus;
  /** Set when the server refused a change while the device was online. */
  error: string | null;
}

const SERVER_STATE: SyncState = { status: "sent", error: null };
let state: SyncState = SERVER_STATE;
const listeners = new Set<() => void>();

function setState(next: SyncState): void {
  if (next.status === state.status && next.error === state.error) return;
  state = next;
  for (const l of listeners) l();
}
export function subscribeSync(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export const getSyncState = (): SyncState => state;
export const getServerSyncState = (): SyncState => SERVER_STATE;

export function isOnline(): boolean {
  return typeof navigator === "undefined" || navigator.onLine !== false;
}

export function isNetworkError(e: unknown): boolean {
  if (!isOnline()) return true;
  const msg = e instanceof Error ? e.message : String(e);
  return /failed to fetch|networkerror|load failed|network request failed|fetch failed|brak połączenia/i.test(msg);
}

const PENDING = "q|";
const SENDING = "f|";
const protocolCacheKey = (inspectionId: string) => `r:protocol:${inspectionId}`;

// Queue edits and the sender both rewrite entries; one at a time, or a fresh edit could be dropped.
let lock: Promise<unknown> = Promise.resolve();
function locked<T>(fn: () => Promise<T>): Promise<T> {
  const next = lock.then(fn, fn);
  lock = next.catch(() => undefined);
  return next;
}

/** Saves changes on the device. Resolves once they are safe there, before anything is sent. */
export function enqueue(ops: Op[]): Promise<void> {
  if (ops.length === 0) return Promise.resolve();
  if (!offlineUser()) return Promise.reject(new Error("Brak zalogowanego użytkownika"));
  return locked(async () => {
    for (const op of ops) {
      const key = PENDING + opKey(op);
      await kvPut("queue", key, mergeOps(await kvGet<Op>("queue", key), op));
    }
    if (state.status !== "sending") setState({ status: "local", error: null });
  });
}

/** Changes not confirmed by the server yet, oldest first for each record. */
export async function pendingOps(): Promise<Op[]> {
  const [sending, pending] = await Promise.all([
    kvEntries<Op>("queue", SENDING),
    kvEntries<Op>("queue", PENDING),
  ]);
  return [...sending, ...pending].map(([, op]) => op);
}

/** Puts back changes whose sending was interrupted, under anything typed since. */
function restore(): Promise<void> {
  return locked(async () => {
    for (const [key, op] of await kvEntries<Op>("queue", SENDING)) {
      const pendingKey = PENDING + key.slice(SENDING.length);
      const newer = await kvGet<Op>("queue", pendingKey);
      await kvPut("queue", pendingKey, newer ? mergeOps(op, newer) : op);
      await kvDel("queue", key);
    }
  });
}

async function confirm(op: Op): Promise<void> {
  if (op.t === "profile") return;
  const key = protocolCacheKey(op.inspectionId);
  const base = await kvGet<{ v: ProtocolData | null }>("cache", key);
  if (base?.v) await kvPut("cache", key, { v: applyOps(base.v, [op]) });
}

let running: Promise<boolean> | null = null;

/** Sends everything waiting on the device. True when nothing is left to send. */
export function runSync(send: (op: Op) => Promise<void>): Promise<boolean> {
  if (!offlineUser()) return Promise.resolve(true);
  running ??= (async () => {
    try {
      await restore();
      for (;;) {
        const entries = await kvEntries<Op>("queue", PENDING);
        if (entries.length === 0) {
          setState({ status: "sent", error: null });
          return true;
        }
        if (!isOnline()) {
          setState({ status: "local", error: null });
          return false;
        }
        setState({ status: "sending", error: null });
        for (const [key] of entries) {
          const sendingKey = SENDING + key.slice(PENDING.length);
          const op = await locked(async () => {
            const current = await kvGet<Op>("queue", key);
            if (!current) return undefined;
            await kvPut("queue", sendingKey, current);
            await kvDel("queue", key);
            return current;
          });
          if (!op) continue;
          await send(op);
          await confirm(op);
          await kvDel("queue", sendingKey);
        }
      }
    } catch (e) {
      await restore().catch(() => undefined);
      setState({
        status: "local",
        error: isNetworkError(e) ? null : e instanceof Error ? e.message : "Nie udało się wysłać zmian",
      });
      return false;
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Network first; the copy kept on the device answers when the network does not. */
export async function cachedRead<T>(key: string, fetcher: () => Promise<T>, waitMs = 8000): Promise<T> {
  if (!offlineUser()) return fetcher();
  const offlineError = new Error(
    "Brak połączenia z internetem – te dane nie zostały jeszcze pobrane na to urządzenie.",
  );
  if (!isOnline()) {
    const cached = await kvGet<{ v: T }>("cache", `r:${key}`);
    if (cached) return cached.v;
    throw offlineError;
  }
  const fresh = fetcher().then(async (v) => {
    await kvPut("cache", `r:${key}`, { v }).catch(() => undefined);
    return v;
  });
  try {
    // A weak signal can leave a request hanging; after a while the saved copy is the better answer.
    const slow = new Promise<"slow">((resolve) => setTimeout(() => resolve("slow"), waitMs));
    const first = await Promise.race([fresh.then((v) => ({ v })), slow]);
    if (first !== "slow") return first.v;
    const cached = await kvGet<{ v: T }>("cache", `r:${key}`);
    if (cached) {
      fresh.catch(() => undefined);
      return cached.v;
    }
    return await fresh;
  } catch (e) {
    const cached = await kvGet<{ v: T }>("cache", `r:${key}`);
    if (cached) return cached.v;
    throw isNetworkError(e) ? offlineError : e;
  }
}
