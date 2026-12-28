import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { isOnline } from "./lib/offline/sync";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  // "always": the data layer answers from the device when offline, so queries must not pause.
  const queryClient = new QueryClient({
    defaultOptions: {
      // Without a connection a retry cannot succeed; show the answer at once.
      queries: { networkMode: "always", retry: (failures) => isOnline() && failures < 3 },
      mutations: { networkMode: "always" },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
  });

  return router;
};
