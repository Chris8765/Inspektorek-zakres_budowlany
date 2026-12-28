import { SignOutButton } from "@lovable.dev/lovable-auth-js";
import { Link, Outlet, createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { Building2, LogOut, UserRound } from "lucide-react";

import { useEffect } from "react";

import { AppLogo } from "@/components/AppLogo";
import { Button } from "@/components/ui/button";
import { SyncBadge } from "@/components/SyncBadge";
import { lovable } from "@/integrations/lovable-client";
import { sync } from "@/lib/protocol/data";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: ({ context }) => {
    if (!context.session) throw redirect({ to: "/" });
  },
  component: Shell,
});

const navLink =
  "inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium hover:bg-accent data-[status=active]:bg-primary data-[status=active]:text-primary-foreground";

function Shell() {
  const router = useRouter();
  const { session: initial } = Route.useRouteContext();
  const { data } = lovable.auth.useSession();
  const user = (data ?? initial)?.user;
  const who = user?.name ?? user?.email ?? "Konto";

  // Changes saved on the device go out when the connection returns, and on a slow retry otherwise.
  useEffect(() => {
    const run = () => void sync();
    run();
    window.addEventListener("online", run);
    const retry = window.setInterval(run, 30000);
    return () => {
      window.removeEventListener("online", run);
      window.clearInterval(retry);
    };
  }, []);

  return (
    <div className="min-h-dvh bg-background">
      {/* App chrome never prints: the protocol must not carry the app's logo or name. */}
      <header className="sticky top-0 z-30 border-b bg-background print:hidden">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-2 sm:px-6">
          <Link to="/budynki" className="flex min-w-0 items-center gap-2">
            <AppLogo className="h-9 shrink-0" />
            <span className="truncate text-sm font-bold text-primary sm:text-base">
              Inspektorek + Zakres Budowlany
            </span>
          </Link>
          <nav className="flex items-center gap-1" aria-label="Główna nawigacja">
            <SyncBadge className="mr-1 hidden sm:inline-flex" announceErrors />
            <Link to="/budynki" className={navLink}>
              <Building2 className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Budynki</span>
              <span className="sr-only sm:hidden">Budynki</span>
            </Link>
            <Link to="/profil" className={navLink}>
              {user?.image ? (
                <img src={user.image} alt="" className="size-5 rounded-full" />
              ) : (
                <UserRound className="size-4" aria-hidden="true" />
              )}
              <span className="hidden max-w-40 truncate md:inline">{who}</span>
              <span className="sr-only md:hidden">Profil</span>
            </Link>
            <SignOutButton
              client={lovable.auth}
              callbackURL="/"
              onSignedOut={() => {
                void router.invalidate();
              }}
            >
              <Button variant="outline" size="sm" aria-label="Wyloguj się">
                <LogOut /> <span className="hidden sm:inline">Wyloguj</span>
              </Button>
            </SignOutButton>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-3 py-5 sm:px-6 print:max-w-none print:p-0">
        <Outlet />
      </main>
    </div>
  );
}

