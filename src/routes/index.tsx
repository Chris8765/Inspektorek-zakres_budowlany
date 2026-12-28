import { SignInButton, SignUpButton } from "@lovable.dev/lovable-auth-js";
import { Navigate, createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { Building2, ClipboardCheck, FileDown } from "lucide-react";
import { useEffect, useState } from "react";

import { AppLogo } from "@/components/AppLogo";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";
import { savedSession } from "@/lib/offline/session";

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): { error?: string; error_description?: string } => ({
    ...(typeof s["error"] === "string" ? { error: s["error"] } : {}),
    ...(typeof s["error_description"] === "string" ? { error_description: s["error_description"] } : {}),
  }),
  beforeLoad: ({ context }) => {
    // No server redirect: "/" is the installed app's start page and must be storable for offline
    // starts, and a redirected response cannot be. The page itself forwards signed-in users.
    if (context.session && typeof window !== "undefined") throw redirect({ to: "/budynki" });
  },
  head: () => ({
    meta: [
      { title: "Logowanie – Inspektorek + Zakres Budowlany" },
      {
        name: "description",
        content: "Zaloguj się, aby prowadzić kartotekę budynków i tworzyć protokoły okresowych kontroli budowlanych.",
      },
      { property: "og:title", content: "Inspektorek + Zakres Budowlany" },
      {
        property: "og:description",
        content: "Protokoły okresowych przeglądów budowlanych z eksportem do PDF i Word.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Login,
});

const FEATURES = [
  { icon: Building2, text: "Kartoteka budynków z historią protokołów" },
  { icon: ClipboardCheck, text: "Kreator protokołu z dziedziczeniem usterek" },
  { icon: FileDown, text: "Eksport do PDF i Word w limicie 5 MB" },
];

function Login() {
  const router = useRouter();
  const search = Route.useSearch();
  const { data: session } = lovable.auth.useSession();
  const [error, setError] = useState<string | null>(null);

  // Offline start from a page saved while signed out: the root route then restores the session
  // kept on this device, or clears it when the server says the user is signed out.
  useEffect(() => {
    if (!session && savedSession()) void router.navigate({ to: "/budynki" });
  }, [session, router]);

  if (session) return <Navigate to="/budynki" />;

  const failed = search.error !== undefined;
  const refused = search.error === "access_denied";
  const common = {
    client: lovable.auth,
    callbackURL: "/budynki",
    errorCallbackURL: "/",
    locale: "pl",
    onSignedIn: () => {
      void router.invalidate();
    },
    onError: (e: Error) => setError(e.message),
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-secondary px-4 py-10">
      <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-card sm:p-8">
        <div className="flex flex-col items-center text-center">
          <AppLogo className="h-20" />
          <h1 className="mt-4 text-2xl font-bold text-primary">Inspektorek + Zakres Budowlany</h1>
          <p className="mt-1 text-sm">Okresowe przeglądy budowlane w jednym miejscu.</p>
        </div>

        <ul className="mt-6 grid gap-2 text-sm">
          {FEATURES.map((f) => (
            <li key={f.text} className="flex items-center gap-2">
              <f.icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
              {f.text}
            </li>
          ))}
        </ul>

        {failed ? (
          <div role="alert" className="mt-6 rounded-md border border-destructive p-3 text-sm">
            <p className="font-semibold text-destructive">Logowanie nie zostało ukończone.</p>
            <p>
              {refused
                ? "To konto nie ma dostępu do aplikacji."
                : (search.error_description ?? "Spróbuj zalogować się ponownie.")}
            </p>
          </div>
        ) : null}

        <div className="mt-6 grid gap-3">
          <SignInButton {...common}>
            <Button size="lg" className="w-full">
              {failed ? "Zaloguj się ponownie" : "Zaloguj się"}
            </Button>
          </SignInButton>
          <SignUpButton {...common}>
            <Button size="lg" variant="outline" className="w-full">
              Utwórz konto
            </Button>
          </SignUpButton>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </div>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Adres e-mail i hasło podasz w następnym kroku.
        </p>
      </div>
    </main>
  );
}
