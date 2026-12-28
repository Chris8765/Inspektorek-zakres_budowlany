import { useAppSession } from "@/lib/offline/use-session";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Building2, Plus } from "lucide-react";
import { useState } from "react";

import { BuildingForm } from "@/components/BuildingForm";
import { Button } from "@/components/ui/button";
import { listBuildings } from "@/lib/protocol/data";

export const Route = createFileRoute("/_authenticated/budynki/")({
  head: () => ({
    meta: [
      { title: "Budynki – Inspektorek + Zakres Budowlany" },
      { name: "description", content: "Kartoteka budynków objętych okresowymi kontrolami." },
      { property: "og:title", content: "Budynki – Inspektorek + Zakres Budowlany" },
      { property: "og:description", content: "Kartoteka budynków objętych okresowymi kontrolami." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Buildings,
});

function Buildings() {
  const session = useAppSession();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const buildings = useQuery({ queryKey: ["buildings"], queryFn: listBuildings, enabled: !!session });

  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h1 className="truncate text-2xl font-bold text-primary">Kartoteka budynków</h1>
        <Button onClick={() => setOpen(true)}>
          <Plus /> Dodaj budynek
        </Button>
      </div>

      {buildings.isError ? (
        <p role="alert" className="rounded-md border border-destructive p-4 text-sm">
          Nie udało się wczytać budynków. Odśwież stronę i spróbuj ponownie.
        </p>
      ) : buildings.data === undefined ? (
        <p className="text-sm text-muted-foreground">Wczytywanie…</p>
      ) : buildings.data.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <Building2 className="mx-auto size-10 text-primary" aria-hidden="true" />
          <p className="mt-3 font-semibold">Nie masz jeszcze żadnego budynku</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Dodaj pierwszy budynek, aby utworzyć dla niego protokół kontroli.
          </p>
          <Button className="mt-4" onClick={() => setOpen(true)}>
            <Plus /> Dodaj budynek
          </Button>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {buildings.data.map((b) => (
            <li key={b.id}>
              <Link
                to="/budynki/$buildingId"
                params={{ buildingId: b.id }}
                className="block h-full overflow-hidden rounded-lg border bg-card shadow-card transition-transform hover:-translate-y-0.5"
              >
                {b.photo ? (
                  <img src={b.photo.data} alt="" className="h-40 w-full border-b object-cover" />
                ) : (
                  <div className="flex h-40 items-center justify-center border-b bg-secondary">
                    <Building2 className="size-10 text-primary" aria-hidden="true" />
                  </div>
                )}
                <div className="p-4">
                  <p className="text-xs font-semibold tracking-wide text-primary uppercase">{b.kind}</p>
                  <p className="mt-1 font-medium whitespace-pre-line">{b.address}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {open ? (
        <BuildingForm
          open={open}
          onOpenChange={setOpen}
          onSaved={(id) => void navigate({ to: "/budynki/$buildingId", params: { buildingId: id } })}
        />
      ) : null}
    </div>
  );
}
