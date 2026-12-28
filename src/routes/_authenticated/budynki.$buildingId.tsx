import { useAppSession } from "@/lib/offline/use-session";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Building2, Eye, FilePlus2, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { BuildingForm } from "@/components/BuildingForm";
import { Button } from "@/components/ui/button";
import { createInspection, deleteBuilding, deleteInspection, getBuilding, listInspections } from "@/lib/protocol/data";
import { KIND_LABELS } from "@/lib/protocol/types";
import { formatDate, formatNextDate } from "@/lib/protocol/rules";

export const Route = createFileRoute("/_authenticated/budynki/$buildingId")({
  head: () => ({
    meta: [
      { title: "Budynek – Inspektorek + Zakres Budowlany" },
      { name: "description", content: "Dane budynku i historia protokołów kontroli." },
      { property: "og:title", content: "Budynek – Inspektorek + Zakres Budowlany" },
      { property: "og:description", content: "Dane budynku i historia protokołów kontroli." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BuildingPage,
});

function BuildingPage() {
  const { buildingId } = Route.useParams();
  const session = useAppSession();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);

  const building = useQuery({
    queryKey: ["building", buildingId],
    queryFn: () => getBuilding(buildingId),
    enabled: !!session,
  });
  const inspections = useQuery({
    queryKey: ["inspections", buildingId],
    queryFn: () => listInspections(buildingId),
    enabled: !!session,
  });

  const create = useMutation({
    mutationFn: () => createInspection(buildingId, session?.user.email ?? ""),
    onSuccess: (id) => {
      void qc.invalidateQueries({ queryKey: ["inspections", buildingId] });
      void navigate({ to: "/protokoly/$inspectionId", params: { inspectionId: id } });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const removeInspection = useMutation({
    mutationFn: deleteInspection,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["inspections", buildingId] }),
    onError: (e: Error) => toast.error(e.message),
  });
  const removeBuilding = useMutation({
    mutationFn: () => deleteBuilding(buildingId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["buildings"] });
      void navigate({ to: "/budynki" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (building.isError) {
    return (
      <p role="alert" className="rounded-md border border-destructive p-4 text-sm">
        Nie udało się wczytać budynku.
      </p>
    );
  }
  if (building.data === undefined) return <p className="text-sm text-muted-foreground">Wczytywanie…</p>;
  if (building.data === null) {
    return (
      <div className="grid gap-3">
        <p>Nie znaleziono budynku.</p>
        <Link to="/budynki" className="text-primary underline">
          Wróć do kartoteki
        </Link>
      </div>
    );
  }
  const b = building.data;
  const list = inspections.data ?? [];

  return (
    <div className="grid gap-5">
      <Link to="/budynki" className="inline-flex items-center gap-1 text-sm font-medium text-primary">
        <ArrowLeft className="size-4" aria-hidden="true" /> Kartoteka budynków
      </Link>

      <section className="overflow-hidden rounded-lg border bg-card shadow-card md:grid md:grid-cols-[320px_minmax(0,1fr)]">
        {b.photo ? (
          <img src={b.photo.data} alt="Zdjęcie budynku" className="h-52 w-full border-b object-cover md:h-full md:border-r md:border-b-0" />
        ) : (
          <div className="flex h-40 items-center justify-center border-b bg-secondary md:h-full md:border-r md:border-b-0">
            <Building2 className="size-12 text-primary" aria-hidden="true" />
          </div>
        )}
        <div className="grid gap-3 p-4 sm:p-5">
          <div>
            <p className="text-xs font-semibold tracking-wide text-primary uppercase">{b.kind}</p>
            <h1 className="mt-1 text-xl font-bold whitespace-pre-line">{b.address}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => create.mutate()} disabled={create.isPending}>
              <FilePlus2 /> Nowy protokół
            </Button>
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil /> Edytuj budynek
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                if (window.confirm("Usunąć budynek razem ze wszystkimi jego protokołami?")) removeBuilding.mutate();
              }}
            >
              <Trash2 /> Usuń
            </Button>
          </div>
          {list.length > 0 ? (
            <p className="text-sm text-muted-foreground">
              Nowy protokół przejmie datę oraz usterki i wnioski z ostatniej kontroli.
            </p>
          ) : null}
        </div>
      </section>

      <section className="grid gap-3">
        <h2 className="text-lg font-semibold text-primary">Historia protokołów</h2>
        {inspections.isError ? (
          <p role="alert" className="text-sm text-destructive">
            Nie udało się wczytać protokołów.
          </p>
        ) : list.length === 0 ? (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            Brak protokołów dla tego budynku.
          </p>
        ) : (
          <ul className="grid gap-3">
            {list.map((p) => (
              <li
                key={p.id}
                className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <p className="font-semibold">
                    Protokół nr {p.number} <span className="font-normal text-primary">· {KIND_LABELS[p.kind]}</span>
                  </p>
                  <p className="text-sm">
                    Kontrola: {formatDate(p.inspection_date)} · Następna:{" "}
                    {formatNextDate(p.next_inspection_date, p.kind)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm">
                    <Link to="/protokoly/$inspectionId" params={{ inspectionId: p.id }}>
                      <Pencil /> Edytuj
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link to="/protokoly/$inspectionId/podglad" params={{ inspectionId: p.id }}>
                      <Eye /> Podgląd
                    </Link>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`Usuń protokół ${p.number}`}
                    onClick={() => {
                      if (window.confirm(`Usunąć protokół nr ${p.number}?`)) removeInspection.mutate(p.id);
                    }}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {editing ? <BuildingForm open={editing} onOpenChange={setEditing} building={b} /> : null}
    </div>
  );
}
