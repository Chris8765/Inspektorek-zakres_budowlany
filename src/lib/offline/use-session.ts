import { getRouteApi } from "@tanstack/react-router";

import { lovable } from "@/integrations/lovable-client";

const root = getRouteApi("__root__");

/** Signed-in user; falls back to the route's session, which survives being offline. */
export function useAppSession() {
  const { session } = root.useRouteContext();
  const { data } = lovable.auth.useSession();
  return data ?? session;
}
