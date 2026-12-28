import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, Eye, FileUp, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Field, Section } from "@/components/Field";
import { PhotoInput } from "@/components/PhotoInput";
import { PresetDialog } from "@/components/PresetDialog";
import { RichTextEditor } from "@/components/RichTextEditor";
import { SizeMeter } from "@/components/SizeMeter";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  CONCLUSIONS_TITLE,
  DEFAULT_CONCLUSIONS,
  TECH_FIELDS,
  CRITERIA_HEAD,
  CRITERIA_ROWS,
  CRITERIA_TITLE,
  DECLARATION,
  LIMIT_BYTES,
  RECOMMENDATIONS_STATEMENT,
  SCOPE_TITLE,
  legalBasis,
  scopeItems,
} from "@/lib/protocol/constants";
import { SyncBadge } from "@/components/SyncBadge";
import type { Op } from "@/lib/offline/queue";
import { useAppSession } from "@/lib/offline/use-session";
import { getProtocol, saveChanges, savePhotos } from "@/lib/protocol/data";
import { fileToPhoto, pdfFileToPhotos } from "@/lib/protocol/images";
import { canHideTech, groupItems, nextInspectionText, formatNextDate, nextInspectionDate, monthToIso } from "@/lib/protocol/rules";
import { allPhotos, estimateBytes, photosBytes, replacePhotos, squeezeToBudget } from "@/lib/protocol/size";
import {
  CONDITIONS,
  KINDS,
  KIND_LABELS,
  CONSTRUCTION_TYPES,
  type Condition,
  type Inspection,
  type InspectionKind,
  type Inspector,
  type Item,
  type Photo,
  type ProtocolData,
  type Tech,
} from "@/lib/protocol/types";

export const Route = createFileRoute("/_authenticated/protokoly/$inspectionId/")({
  head: () => ({
    meta: [
      { title: "Protokół kontroli – edycja" },
      { name: "description", content: "Kreator protokołu okresowej kontroli budynku." },
      { property: "og:title", content: "Protokół kontroli – edycja" },
      { property: "og:description", content: "Kreator protokołu okresowej kontroli budynku." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: EditorPage,
});

const ATTACHMENT_SLOTS = [
  "Uprawnienia budowlane",
  "Potwierdzenie przynależności do izby inżynierów",
] as const;

function EditorPage() {
  const { inspectionId } = Route.useParams();
  const session = useAppSession();
  const query = useQuery({
    queryKey: ["protocol", inspectionId],
    queryFn: () => getProtocol(inspectionId),
    enabled: !!session,
    staleTime: Infinity,
    gcTime: 0,
  });

  if (query.isError) {
    return (
      <p role="alert" className="rounded-md border border-destructive p-4 text-sm">
        Nie udało się wczytać protokołu.
      </p>
    );
  }
  if (query.data === undefined) return <p className="text-sm text-muted-foreground">Wczytywanie…</p>;
  if (query.data === null) {
    return (
      <div className="grid gap-3">
        <p>Nie znaleziono protokołu.</p>
        <Link to="/budynki" className="text-primary underline">
          Wróć do kartoteki
        </Link>
      </div>
    );
  }
  return <Editor key={inspectionId} initial={query.data} userId={session?.user.id ?? ""} />;
}

interface Pending {
  inspection: Partial<Inspection>;
  items: Map<string, Partial<Item>>;
  deleted: Set<string>;
  profile: Inspector | null;
}

const emptyPending = (): Pending => ({ inspection: {}, items: new Map(), deleted: new Set(), profile: null });

function Editor({ initial, userId }: { initial: ProtocolData; userId: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [data, setData] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [presetFor, setPresetFor] = useState<string | null>(null);
  const [overLimit, setOverLimit] = useState(false);

  const dataRef = useRef(data);
  dataRef.current = data;
  const pending = useRef<Pending>(emptyPending());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const id = initial.inspection.id;

  const flush = useCallback((): Promise<void> => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const batch = pending.current;
    pending.current = emptyPending();
    const empty =
      Object.keys(batch.inspection).length === 0 &&
      batch.items.size === 0 &&
      batch.deleted.size === 0 &&
      batch.profile === null;
    if (empty) return chain.current;
    chain.current = chain.current
      .then(async () => {
        const ops: Op[] = [];
        if (Object.keys(batch.inspection).length > 0) {
          ops.push({ t: "inspection", inspectionId: id, patch: batch.inspection });
        }
        for (const [itemId, patch] of batch.items) {
          if (!batch.deleted.has(itemId)) ops.push({ t: "item", inspectionId: id, itemId, patch });
        }
        for (const itemId of batch.deleted) ops.push({ t: "itemDelete", inspectionId: id, itemId });
        if (batch.profile && userId) ops.push({ t: "profile", userId, inspector: batch.profile });
        // Safe on the device first; sending follows on its own once there is a connection.
        await saveChanges(ops);
        if (timer.current === null) setDirty(false);
      })
      .catch((e: unknown) => {
        toast.error(
          e instanceof Error ? `Nie zapisano zmian na urządzeniu: ${e.message}` : "Nie zapisano zmian na urządzeniu",
        );
      });
    return chain.current;
  }, [id, userId]);

  const schedule = useCallback(() => {
    setDirty(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 700);
  }, [flush]);

  useEffect(
    () => () => {
      void flush().then(() => {
        void qc.invalidateQueries({ queryKey: ["inspections"] });
        void qc.invalidateQueries({ queryKey: ["profile"] });
      });
    },
    [flush, qc],
  );

  const patch = (p: Partial<Inspection>) => {
    setData((d) => ({ ...d, inspection: { ...d.inspection, ...p } }));
    Object.assign(pending.current.inspection, p);
    if (p.inspector) pending.current.profile = p.inspector;
    schedule();
  };

  const patchItem = (itemId: string, p: Partial<Item>) => {
    setData((d) => ({ ...d, items: d.items.map((i) => (i.id === itemId ? { ...i, ...p } : i)) }));
    pending.current.items.set(itemId, { ...pending.current.items.get(itemId), ...p });
    schedule();
  };

  const addItem = (category: string) => {
    const item: Item = {
      id: crypto.randomUUID(),
      position: Math.max(-1, ...dataRef.current.items.map((i) => i.position)) + 1,
      element: "",
      condition: "dobry",
      remarks: "",
      photos: [],
      category,
    };
    setData((d) => ({ ...d, items: [...d.items, item] }));
    pending.current.items.set(item.id, { position: item.position, element: "", condition: "dobry", category });
    schedule();
  };

  const removeItem = (itemId: string) => {
    setData((d) => ({ ...d, items: d.items.filter((i) => i.id !== itemId) }));
    pending.current.deleted.add(itemId);
    schedule();
  };

  // ----- 5 MB guard: tighten compression automatically when the estimate passes the limit -----
  const bytes = estimateBytes(data);
  const squeezing = useRef(false);
  const failedAt = useRef(-1);
  useEffect(() => {
    if (bytes <= LIMIT_BYTES) {
      setOverLimit(false);
      return;
    }
    if (squeezing.current || failedAt.current === bytes) return;
    squeezing.current = true;
    void (async () => {
      try {
        const { replaced, fits } = await squeezeToBudget(dataRef.current);
        const next = replacePhotos(dataRef.current, replaced);
        setData(next);
        await flush();
        await savePhotos(next);
        if (fits) {
          toast.warning("Przekroczono limit 5 MB – zdjęcia zostały mocniej skompresowane.");
        } else {
          failedAt.current = estimateBytes(next);
          setOverLimit(true);
          toast.error("Zdjęć jest za dużo, aby zmieścić protokół w 5 MB. Usuń część zdjęć.");
        }
      } catch {
        toast.error("Nie udało się skompresować zdjęć");
      } finally {
        squeezing.current = false;
      }
    })();
  }, [bytes, flush]);

  const withBusy = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Nie udało się wczytać pliku");
    } finally {
      setBusy(null);
    }
  };

  const addItemPhotos = (itemId: string, files: File[]) =>
    withBusy(itemId, async () => {
      const photos: Photo[] = [];
      for (const f of files) photos.push(await fileToPhoto(f));
      const current = dataRef.current.items.find((i) => i.id === itemId)?.photos ?? [];
      patchItem(itemId, { photos: [...current, ...photos] });
    });

  const setSignature = (files: File[]) =>
    withBusy("signature", async () => {
      const f = files[0];
      if (!f) return;
      patch({ signature: await fileToPhoto(f, 800, 0.85) });
    });

  const addAttachment = (label: string, file: File) =>
    withBusy(label, async () => {
      const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      const pages = isPdf ? await pdfFileToPhotos(file) : [await fileToPhoto(file, 1600, 0.75)];
      const labelled = pages.map((p, n) => ({
        ...p,
        label: pages.length > 1 ? `${label} (str. ${n + 1})` : label,
      }));
      const others = dataRef.current.inspection.attachments.filter((a) => !a.label?.startsWith(label));
      patch({ attachments: [...others, ...labelled] });
    });

  const p = data.inspection;
  const setInspector = (k: keyof Inspector) => (e: React.ChangeEvent<HTMLInputElement>) =>
    patch({ inspector: { ...dataRef.current.inspection.inspector, [k]: e.target.value } });
  const setTech = (k: keyof Tech) => (e: React.ChangeEvent<HTMLInputElement>) =>
    patch({ tech: { ...dataRef.current.inspection.tech, [k]: e.target.value } });
  const text =
    (k: "owner_name" | "owner_address" | "owner_phone" | "previous_defects" | "repairs_done" | "reported_defects" | "unresolved" | "conclusions" | "number") =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      patch({ [k]: e.target.value });

  return (
    <div className="grid gap-5 pb-24">
      <div className="grid gap-2">
        <Link
          to="/budynki/$buildingId"
          params={{ buildingId: data.building.id }}
          className="inline-flex items-center gap-1 text-sm font-medium text-primary"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> {data.building.kind}
        </Link>
        <h1 className="text-2xl font-bold text-primary">Protokół nr {p.number}</h1>
        <p className="text-sm whitespace-pre-line">{data.building.address}</p>
      </div>

      <Section title="1. Protokół">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Numer protokołu" hint="Nadawany automatycznie: numer/miesiąc/rok">
            <Input value={p.number} onChange={text("number")} maxLength={40} />
          </Field>
          <div className="grid gap-1.5">
            <span className="text-sm font-medium" id="kind-label">
              Rodzaj kontroli
            </span>
            <Select
              value={p.kind}
              onValueChange={(v) => {
                const kind = v as InspectionKind;
                patch({ kind, next_inspection_date: nextInspectionDate(p.inspection_date, kind) });
              }}
            >
              <SelectTrigger aria-labelledby="kind-label" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {KINDS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {KIND_LABELS[k]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Field label="Data kontroli">
            <Input
              type="date"
              value={p.inspection_date}
              onChange={(e) => {
                if (e.target.value === "") return;
                patch({
                  inspection_date: e.target.value,
                  next_inspection_date: nextInspectionDate(e.target.value, p.kind),
                });
              }}
            />
          </Field>
          <Field
            label="Data następnej kontroli"
            hint={
              p.kind === "pięcioletni"
                ? "Terminy liczone od daty kontroli: +1 rok i +5 lat"
                : p.kind === "półroczny"
                  ? `I połowa roku → listopad, II połowa → kwiecień następnego roku. Na protokole: ${formatNextDate(p.next_inspection_date, p.kind)}`
                  : `Na protokole: ${formatNextDate(p.next_inspection_date, p.kind)}`
            }
          >
            {p.kind === "pięcioletni" ? (
              <p className="whitespace-pre-line rounded-md border p-3">{nextInspectionText(p.inspection_date, p.next_inspection_date, p.kind)}</p>
            ) : (
              <Input
                type="month"
                value={(p.next_inspection_date ?? "").slice(0, 7)}
                onChange={(e) => {
                  if (e.target.value !== "") patch({ next_inspection_date: monthToIso(e.target.value) });
                }}
              />
            )}
          </Field>
        </div>
      </Section>

      <Section title="2. Podstawa prawna">
        <p className="text-sm">{legalBasis(p.kind)}</p>
      </Section>

      <Section title="3. Zakres kontroli">
        <div className="border border-foreground p-3 text-sm">
          <p className="mb-2 font-bold">{SCOPE_TITLE}</p>
          <ol className="list-none space-y-1">
            {scopeItems(p.kind).map((item, index) => <li key={item}>{index + 1}) {item}</li>)}
          </ol>
        </div>
      </Section>

      <Section title="4. Kontrolujący">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Imię i nazwisko" className="sm:col-span-2">
            <Input value={p.inspector.full_name} onChange={setInspector("full_name")} maxLength={200} />
          </Field>
          <Field label="Nr uprawnień budowlanych">
            <Input value={p.inspector.license_no} onChange={setInspector("license_no")} maxLength={100} />
          </Field>
          <Field label="Nr członkowski">
            <Input value={p.inspector.membership_no} onChange={setInspector("membership_no")} maxLength={100} />
          </Field>
          <Field label="Telefon">
            <Input type="tel" value={p.inspector.phone} onChange={setInspector("phone")} maxLength={50} />
          </Field>
          <Field label="E-mail">
            <Input type="email" value={p.inspector.email} onChange={setInspector("email")} maxLength={200} />
          </Field>
        </div>
        <p className="text-xs text-muted-foreground">
          Te dane zapisują się w Twoim profilu i wstawią się same do kolejnych protokołów.
        </p>
      </Section>

      <Section title="5. Zarządca / właściciel">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Imię i nazwisko lub nazwa">
            <Input value={p.owner_name} onChange={text("owner_name")} maxLength={300} />
          </Field>
          <Field label="Telefon (opcjonalnie)">
            <Input type="tel" value={p.owner_phone} onChange={text("owner_phone")} maxLength={50} />
          </Field>
          <Field label="Adres" className="sm:col-span-2">
            <Input value={p.owner_address} onChange={text("owner_address")} maxLength={500} />
          </Field>
        </div>
      </Section>

      <Section title="6. Poprzednia kontrola">
        <Field label="Data poprzedniej kontroli" className="sm:max-w-xs">
          <Input
            type="date"
            value={p.previous_inspection_date ?? ""}
            onChange={(e) => patch({ previous_inspection_date: e.target.value === "" ? null : e.target.value })}
          />
        </Field>
        <Field
          label="Wnioski i usterki z poprzedniej kontroli"
          hint="Wczytywane automatycznie z ostatniego protokołu tego budynku."
        >
          <Textarea value={p.previous_defects} onChange={text("previous_defects")} rows={5} />
        </Field>
        <Field label="Zakres wykonanych robót remontowych">
          <Textarea value={p.repairs_done} onChange={text("repairs_done")} rows={3} />
        </Field>
        <Field label="Wady i usterki zgłoszone przez użytkowników lokali">
          <Textarea value={p.reported_defects} onChange={text("reported_defects")} rows={3} />
        </Field>
        <Field label="Zakres niewykonanych robót i nieusuniętych usterek">
          <Textarea value={p.unresolved} onChange={text("unresolved")} rows={3} />
        </Field>
      </Section>

      <Section title="7. Zalecane remonty">
        <p className="border border-foreground p-3 text-sm">{RECOMMENDATIONS_STATEMENT}</p>
        <RichTextEditor
          label="Zalecenia"
          value={p.recommendations_html}
          onChange={(html) => {
            if (html !== dataRef.current.inspection.recommendations_html) patch({ recommendations_html: html });
          }}
        />
      </Section>

      <Section title="8. Dane techniczne budynku">
        <p className="text-muted-foreground">Możesz usunąć puste pozycje. Wypełnione dane pozostają w protokole.</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TECH_FIELDS.filter(([key]) => !p.hidden_tech.includes(key) || !canHideTech(p.tech, key)).map(([key, label]) => (
            <div key={key} className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
              <Field label={label}>
                <Input inputMode={key.startsWith("floors") ? "numeric" : "decimal"} value={p.tech[key]} onChange={setTech(key)} maxLength={30} />
              </Field>
              <Button type="button" variant="ghost" size="icon" aria-label={`Usuń pozycję: ${label}`} disabled={!canHideTech(p.tech, key)} onClick={() => {
                if (canHideTech(dataRef.current.inspection.tech, key)) patch({ hidden_tech: [...new Set([...dataRef.current.inspection.hidden_tech, key])] });
              }}><Trash2 /></Button>
            </div>
          ))}
        </div>
        {p.hidden_tech.length > 0 ? <div><Button type="button" variant="outline" onClick={() => patch({ hidden_tech: [] })}>Przywróć puste pozycje</Button></div> : null}
      </Section>

      <Section title="Rodzaj konstrukcji">
        <div className="flex flex-wrap gap-5">
          {CONSTRUCTION_TYPES.map((kind) => <label key={kind} className="flex min-h-11 items-center gap-2">
            <Checkbox checked={p.construction_types.includes(kind)} onCheckedChange={(checked) => {
              const current = dataRef.current.inspection.construction_types;
              patch({ construction_types: checked === true ? [...new Set([...current, kind])] : current.filter((k) => k !== kind) });
            }} />{kind}
          </label>)}
        </div>
      </Section>

      <Section title="9. Elementy budynku">
        {groupItems(data.items, p.kind).map((group) => (
          <div key={group.title} className="grid gap-4">
            <h3 className="font-bold text-primary">{group.title}</h3>
            <ol className="grid gap-4">
          {group.items.map((item) => {
            const idx = data.items.findIndex((i) => i.id === item.id);
            return (
            <li key={item.id} className="grid gap-3 rounded-md border p-3">
              <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                  {idx + 1}
                </span>
                <Input
                  aria-label={`Element ${idx + 1}`}
                  placeholder="Nazwa elementu, np. Fundamenty"
                  value={item.element}
                  onChange={(e) => patchItem(item.id, { element: e.target.value })}
                  maxLength={200}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Usuń element ${idx + 1}`}
                  onClick={() => removeItem(item.id)}
                >
                  <Trash2 />
                </Button>
              </div>
              <div role="radiogroup" aria-label={`Stan techniczny elementu ${idx + 1}`} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {CONDITIONS.map((c: Condition) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={item.condition === c}
                    onClick={() => patchItem(item.id, { condition: c })}
                    className={`rounded-md border px-2 py-2 text-sm font-medium ${
                      item.condition === c ? "bg-primary text-primary-foreground" : "bg-background hover:bg-accent"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <Textarea
                aria-label={`Uwagi do elementu ${idx + 1}`}
                placeholder="Uwagi"
                value={item.remarks}
                onChange={(e) => patchItem(item.id, { remarks: e.target.value })}
                rows={2}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setPresetFor(item.id)}>
                  <BookOpen /> Słownik usterek
                </Button>
                <PhotoInput
                  label={`Zdjęcia elementu ${idx + 1}`}
                  multiple
                  busy={busy === item.id}
                  onFiles={(files) => void addItemPhotos(item.id, files)}
                />
              </div>
              {item.photos.length > 0 ? (
                <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {item.photos.map((ph) => (
                    <li key={ph.id} className="relative">
                      <img src={ph.data} alt="" className="aspect-square w-full rounded-md border object-cover" />
                      <Button
                        size="icon"
                        variant="destructive"
                        className="absolute top-1 right-1 size-7"
                        aria-label="Usuń zdjęcie"
                        onClick={() => patchItem(item.id, { photos: item.photos.filter((x) => x.id !== ph.id) })}
                      >
                        <Trash2 />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ); })}
            </ol>
            <div><Button type="button" onClick={() => addItem(group.title)} aria-label={`Dodaj element: ${group.title}`}><Plus /> Dodaj element</Button></div>
          </div>
        ))}
      </Section>

      {p.kind === "pięcioletni" ? <Section title="Estetyka budynku">
        <ol className="grid gap-4">
          {p.aesthetics.map((item, idx) => <li key={item.id} className="grid gap-3 rounded-md border p-3">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <Input aria-label={`Estetyka – element ${idx + 1}`} value={item.element} onChange={(e) => patch({ aesthetics: p.aesthetics.map((i) => i.id === item.id ? { ...i, element: e.target.value } : i) })} maxLength={200} />
              <Button type="button" variant="ghost" size="icon" aria-label={`Usuń pozycję estetyki ${idx + 1}`} onClick={() => patch({ aesthetics: p.aesthetics.filter((i) => i.id !== item.id) })}><Trash2 /></Button>
            </div>
            <div role="radiogroup" aria-label={`Stan estetyki ${idx + 1}`} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CONDITIONS.map((c) => <button key={c} type="button" role="radio" aria-checked={item.condition === c} onClick={() => patch({ aesthetics: p.aesthetics.map((i) => i.id === item.id ? { ...i, condition: c } : i) })} className={`rounded-md border px-2 py-2 ${item.condition === c ? "bg-primary text-primary-foreground" : "bg-background hover:bg-accent"}`}>{c}</button>)}
            </div>
            <Textarea aria-label={`Uwagi do estetyki ${idx + 1}`} value={item.remarks} onChange={(e) => patch({ aesthetics: p.aesthetics.map((i) => i.id === item.id ? { ...i, remarks: e.target.value } : i) })} rows={2} />
          </li>)}
        </ol>
        <div><Button type="button" onClick={() => patch({ aesthetics: [...p.aesthetics, { id: crypto.randomUUID(), element: "", condition: "dobry", remarks: "" }] })}><Plus /> Dodaj pozycję estetyki</Button></div>
      </Section> : null}

      <Section title={`10. ${CRITERIA_TITLE}`}>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {CRITERIA_HEAD.map((h) => (
                  <th key={h} scope="col" className="border px-2 py-1.5 text-left">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CRITERIA_ROWS.map((r) => (
                <tr key={r[0]}>
                  {r.map((c, i) => (
                    <td key={i} className="border px-2 py-1.5 align-top">
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="11. Wnioski końcowe">
        <div className="border border-foreground p-3">
        <p className="mb-3 font-bold">{CONCLUSIONS_TITLE}</p>
        <ul className="list-disc space-y-3 pl-5">
          {(p.conclusions === "" ? [] : p.conclusions.split("\n")).map((point, idx, points) => <li key={idx}>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
              <Textarea aria-label={`Wniosek ${idx + 1}`} value={point} rows={3} onChange={(e) => patch({ conclusions: points.map((v, n) => n === idx ? e.target.value.replace(/\n/g, " ") : v).join("\n") })} />
              <Button type="button" variant="ghost" size="icon" aria-label={`Usuń wniosek ${idx + 1}`} onClick={() => patch({ conclusions: points.filter((_, n) => n !== idx).join("\n") })}><Trash2 /></Button>
            </div>
          </li>)}
        </ul>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => patch({ conclusions: p.conclusions === "" ? " " : `${p.conclusions}\n ` })}><Plus /> Dodaj wniosek</Button>
          <Button type="button" variant="outline" onClick={() => {
            if (window.confirm("Zastąpić obecne wnioski nową listą domyślną?")) patch({ conclusions: DEFAULT_CONCLUSIONS });
          }}>Wstaw domyślne wnioski</Button>
        </div>
      </Section>

      <Section title="12. Oświadczenie, podpis i załączniki">
        <p className="text-sm font-medium">{DECLARATION}</p>
        <div className="grid gap-2">
          <span className="text-sm font-medium">Podpis (plik .jpg)</span>
          {p.signature ? (
            <div className="flex items-center gap-3">
              <img src={p.signature.data} alt="Podpis" className="h-16 rounded-md border bg-background object-contain px-2" />
              <Button variant="outline" size="sm" onClick={() => patch({ signature: null })}>
                <Trash2 /> Usuń podpis
              </Button>
            </div>
          ) : null}
          <FileButton
            label="Wgraj podpis"
            accept=".jpg,.jpeg,image/jpeg"
            busy={busy === "signature"}
            onFile={(f) => void setSignature([f])}
          />
        </div>
        {ATTACHMENT_SLOTS.map((slot) => {
          const pages = p.attachments.filter((a) => a.label?.startsWith(slot));
          return (
            <div key={slot} className="grid gap-2">
              <span className="text-sm font-medium">{slot} (.pdf lub .jpg)</span>
              {pages.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  {pages.map((a) => (
                    <img key={a.id} src={a.data} alt={a.label ?? slot} className="h-24 rounded-md border object-contain" />
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => patch({ attachments: p.attachments.filter((a) => !a.label?.startsWith(slot)) })}
                  >
                    <Trash2 /> Usuń
                  </Button>
                </div>
              ) : null}
              <FileButton
                label={pages.length > 0 ? "Zamień plik" : "Wgraj plik"}
                accept=".pdf,.jpg,.jpeg,application/pdf,image/jpeg"
                busy={busy === slot}
                onFile={(f) => void addAttachment(slot, f)}
                ariaLabel={slot}
              />
            </div>
          );
        })}
      </Section>

      {overLimit ? (
        <p role="alert" className="flex items-start gap-2 rounded-md border border-destructive p-3 text-sm">
          <TriangleAlert className="size-4 shrink-0 text-destructive" aria-hidden="true" />
          Protokół przekracza 5 MB mimo najmocniejszej kompresji. Usuń część zdjęć lub załączników.
        </p>
      ) : null}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background print:hidden">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2 sm:px-6">
          <div className="grid gap-0.5">
            <SizeMeter bytes={bytes} />
            <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              <SyncBadge dirty={dirty} />
              <span>
                {allPhotos(data).length} zdjęć ({(photosBytes(allPhotos(data)) / 1048576).toFixed(1)} MB)
              </span>
            </span>
          </div>
          <Button
            onClick={() => {
              void flush().then(() =>
                navigate({ to: "/protokoly/$inspectionId/podglad", params: { inspectionId: id } }),
              );
            }}
          >
            <Eye /> Podgląd i eksport
          </Button>
        </div>
      </div>

      <PresetDialog
        open={presetFor !== null}
        onOpenChange={(o) => {
          if (!o) setPresetFor(null);
        }}
        onPick={(t) => {
          if (!presetFor) return;
          const current = dataRef.current.items.find((i) => i.id === presetFor)?.remarks ?? "";
          patchItem(presetFor, { remarks: current.trim() === "" ? t : `${current.trim()} ${t}` });
        }}
      />
    </div>
  );
}

function FileButton({
  label,
  accept,
  busy,
  onFile,
  ariaLabel,
}: {
  label: string;
  accept: string;
  busy: boolean;
  onFile: (f: File) => void;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div>
      <input
        ref={ref}
        type="file"
        accept={accept}
        className="hidden"
        aria-label={ariaLabel ?? label}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => ref.current?.click()}>
        <FileUp /> {busy ? "Wczytywanie…" : label}
      </Button>
    </div>
  );
}
