import type { ClientSession } from "@lovable.dev/lovable-auth-js";

import { loadSession } from "@/integrations/auth/session";

import { forgetSavedPages } from "./register-sw";
import { setOfflineUser } from "./store";

// The session kept here holds the user's name and id only, never a token. It lets the app open
// underground; data access on the server still needs a real, live session.
const KEY = "inspektorek.session";

export function savedSession(): ClientSession | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as ClientSession) : null;
  } catch {
    return null;
  }
}

export function rememberSession(session: ClientSession | null): void {
  if (!session) return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    // Storage full or blocked: offline start will ask to sign in.
  }
}

function forget(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // nothing to clear
  }
  void forgetSavedPages();
}

async function serverReachable(): Promise<boolean> {
  try {
    await fetch(`/robots.txt?ping=${Date.now()}`, { method: "HEAD", cache: "no-store" });
    return true;
  } catch {
    return false;
  }
}

async function resolve(): Promise<ClientSession | null> {
  if (typeof window === "undefined") return loadSession();
  const saved = savedSession();
  if (navigator.onLine === false) return saved;

  const fresh = loadSession().then((s) => ({ s }));
  // With a weak signal the request can hang; a known user should not wait for it.
  const answer = saved
    ? await Promise.race([fresh, new Promise<null>((r) => setTimeout(() => r(null), 5000))])
    : await fresh;
  if (answer === null) return saved;
  if (answer.s) {
    rememberSession(answer.s);
    return answer.s;
  }
  // "No session" is also what a failed request looks like. Sign out only when the server answers.
  if (saved && !(await serverReachable())) return saved;
  forget();
  return null;
}

/** The session for route guards: live when there is a connection, the saved one without it. */
export async function loadSessionOffline(): Promise<ClientSession | null> {
  const session = await resolve();
  if (typeof window !== "undefined") setOfflineUser(session?.user.id ?? null);
  return session;
}
