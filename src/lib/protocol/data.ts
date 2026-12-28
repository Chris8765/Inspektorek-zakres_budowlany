import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables, TablesUpdate } from "@/integrations/supabase/types";

import { applyOps, type Op } from "@/lib/offline/queue";
import { cachedRead, enqueue, isNetworkError, pendingOps, runSync } from "@/lib/offline/sync";

import { DEFAULT_CONCLUSIONS, ELEMENT_GROUPS, OLD_DEFAULT_CONCLUSIONS } from "./constants";
import { htmlToRuns, runsToText } from "./richtext";
import { inheritedDefects, nextInspectionDate, nextProtocolNumber, numberSuffix, todayIso } from "./rules";
import {
  CONDITIONS,
  EMPTY_INSPECTOR,
  EMPTY_TECH,
  KINDS,
  type Building,
  type AestheticItem,
  type Condition,
  type Inspection,
  type InspectionKind,
  type Inspector,
  type Item,
  type Photo,
  type ProtocolData,
  type Tech,
} from "./types";

function fail(error: { message: string } | null): void {
  if (!error) return;
  throw new Error(
    isNetworkError(new Error(error.message))
      ? "Brak połączenia z internetem – tę czynność wykonasz po odzyskaniu sieci."
      : error.message,
  );
}

function parsePhoto(s: string | null): Photo | null {
  if (!s) return null;
  try {
    const p = JSON.parse(s) as Photo;
    return p && typeof p.data === "string" ? p : null;
  } catch {
    return null;
  }
}

const json = (v: unknown) => v as NonNullable<Json>;

function toBuilding(r: Pick<Tables<"buildings">, "id" | "kind" | "address" | "photo">): Building {
  return { id: r.id, kind: r.kind, address: r.address, photo: parsePhoto(r.photo) };
}

function toItem(r: Tables<"inspection_items">): Item {
  const condition = (CONDITIONS as readonly string[]).includes(r.condition)
    ? (r.condition as Condition)
    : "dobry";
  return {
    id: r.id,
    position: r.position,
    element: r.element,
    condition,
    remarks: r.remarks,
    photos: Array.isArray(r.photos) ? (r.photos as unknown as Photo[]) : [],
    category: r.category,
  };
}

function toInspection(r: Tables<"inspections">): Inspection {
  const kind = (KINDS as readonly string[]).includes(r.kind) ? (r.kind as InspectionKind) : "roczny";
  return {
    id: r.id,
    building_id: r.building_id,
    number: r.number,
    kind,
    inspection_date: r.inspection_date,
    next_inspection_date: r.next_inspection_date,
    inspector: { ...EMPTY_INSPECTOR, ...(r.inspector as unknown as Partial<Inspector>) },
    owner_name: r.owner_name,
    owner_address: r.owner_address,
    owner_phone: r.owner_phone,
    previous_inspection_date: r.previous_inspection_date,
    previous_defects: r.previous_defects,
    repairs_done: r.repairs_done,
    reported_defects: r.reported_defects,
    unresolved: r.unresolved,
    recommendations_html: r.recommendations_html,
    tech: { ...EMPTY_TECH, ...(r.tech as unknown as Partial<Tech>) },
    conclusions: r.conclusions === OLD_DEFAULT_CONCLUSIONS ? DEFAULT_CONCLUSIONS : r.conclusions,
    signature: parsePhoto(r.signature),
    attachments: Array.isArray(r.attachments) ? (r.attachments as unknown as Photo[]) : [],
    construction_types: r.construction_types,
    hidden_tech: r.hidden_tech,
    aesthetics: Array.isArray(r.aesthetics) ? (r.aesthetics as unknown as AestheticItem[]) : [],
  };
}

function inspectionRow(patch: Partial<Inspection>): TablesUpdate<"inspections"> {
  const { inspector, tech, signature, attachments, aesthetics, id: _id, building_id: _b, ...rest } = patch;
  const row: TablesUpdate<"inspections"> = { ...rest, updated_at: new Date().toISOString() };
  if (inspector !== undefined) row.inspector = json(inspector);
  if (tech !== undefined) row.tech = json(tech);
  if (attachments !== undefined) row.attachments = json(attachments);
  if (aesthetics !== undefined) row.aesthetics = json(aesthetics);
  if (signature !== undefined) row.signature = signature ? JSON.stringify(signature) : null;
  return row;
}

// ---------- buildings ----------

export function listBuildings(): Promise<Building[]> {
  return cachedRead("buildings", fetchBuildings);
}

async function fetchBuildings(): Promise<Building[]> {
  const { data, error } = await supabase
    .from("buildings")
    .select("id, kind, address, photo")
    .order("created_at", { ascending: false });
  fail(error);
  return (data ?? []).map(toBuilding);
}

export function getBuilding(id: string): Promise<Building | null> {
  return cachedRead(`building:${id}`, () => fetchBuilding(id));
}

async function fetchBuilding(id: string): Promise<Building | null> {
  const { data, error } = await supabase
    .from("buildings")
    .select("id, kind, address, photo")
    .eq("id", id)
    .maybeSingle();
  fail(error);
  return data ? toBuilding(data) : null;
}

export async function saveBuilding(input: {
  id?: string;
  kind: string;
  address: string;
  photo: Photo | null;
}): Promise<string> {
  const row = {
    kind: input.kind,
    address: input.address,
    photo: input.photo ? JSON.stringify(input.photo) : null,
  };
  if (input.id) {
    const { error } = await supabase.from("buildings").update(row).eq("id", input.id);
    fail(error);
    return input.id;
  }
  const { data, error } = await supabase.from("buildings").insert(row).select("id").single();
  fail(error);
  if (!data) throw new Error("Nie udało się zapisać budynku");
  return data.id;
}

export async function deleteBuilding(id: string): Promise<void> {
  const { error } = await supabase.from("buildings").delete().eq("id", id);
  fail(error);
}

// ---------- inspections ----------

export interface InspectionSummary {
  id: string;
  number: string;
  kind: InspectionKind;
  inspection_date: string;
  next_inspection_date: string | null;
}

export function listInspections(buildingId: string): Promise<InspectionSummary[]> {
  return cachedRead(`inspections:${buildingId}`, () => fetchInspections(buildingId));
}

async function fetchInspections(buildingId: string): Promise<InspectionSummary[]> {
  const { data, error } = await supabase
    .from("inspections")
    .select("id, number, kind, inspection_date, next_inspection_date")
    .eq("building_id", buildingId)
    .order("inspection_date", { ascending: false })
    .order("created_at", { ascending: false });
  fail(error);
  return (data ?? []).map((r) => ({
    ...r,
    kind: (KINDS as readonly string[]).includes(r.kind) ? (r.kind as InspectionKind) : "roczny",
  }));
}

/**
 * The protocol with every change made on this device: unsent changes are sent first when the
 * network allows, and whatever is still waiting is laid over the downloaded (or saved) copy.
 */
export async function getProtocol(inspectionId: string): Promise<ProtocolData | null> {
  await sync();
  const base = await cachedRead(`protocol:${inspectionId}`, () => fetchProtocol(inspectionId));
  return base ? applyOps(base, await pendingOps()) : null;
}

async function fetchProtocol(inspectionId: string): Promise<ProtocolData | null> {
  const { data: insp, error } = await supabase
    .from("inspections")
    .select("*")
    .eq("id", inspectionId)
    .maybeSingle();
  fail(error);
  if (!insp) return null;
  const [itemsRes, building] = await Promise.all([
    supabase.from("inspection_items").select("*").eq("inspection_id", inspectionId).order("position"),
    fetchBuilding(insp.building_id),
  ]);
  fail(itemsRes.error);
  if (!building) return null;
  return { building, inspection: toInspection(insp), items: (itemsRes.data ?? []).map(toItem) };
}

export function getProfile(): Promise<Inspector | null> {
  return cachedRead("profile", fetchProfile);
}

async function fetchProfile(): Promise<Inspector | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("full_name, license_no, membership_no, phone, email")
    .maybeSingle();
  fail(error);
  return data;
}

export async function saveProfile(userId: string, inspector: Inspector): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .upsert({ user_id: userId, ...inspector, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  fail(error);
}

/**
 * Creates a protocol for a building. Data of the latest protocol of that building
 * (date, defects, conclusions) lands in "Poprzednia kontrola".
 */
export async function createInspection(buildingId: string, fallbackEmail: string): Promise<string> {
  const date = todayIso();
  const kind: InspectionKind = "roczny";

  const [profile, numbersRes, prevRes] = await Promise.all([
    getProfile(),
    supabase.from("inspections").select("number").like("number", `%${numberSuffix(date)}`),
    supabase
      .from("inspections")
      .select("*")
      .eq("building_id", buildingId)
      .order("inspection_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  fail(numbersRes.error);
  fail(prevRes.error);

  const prev = prevRes.data ? toInspection(prevRes.data) : null;
  let prevItems: Item[] = [];
  if (prev) {
    const { data, error } = await supabase
      .from("inspection_items")
      .select("*")
      .eq("inspection_id", prev.id)
      .order("position");
    fail(error);
    prevItems = (data ?? []).map(toItem);
  }

  const inspector: Inspector = profile ?? { ...EMPTY_INSPECTOR, email: fallbackEmail };
  const { data: created, error } = await supabase
    .from("inspections")
    .insert({
      building_id: buildingId,
      number: nextProtocolNumber((numbersRes.data ?? []).map((r) => r.number), date),
      kind,
      inspection_date: date,
      next_inspection_date: nextInspectionDate(date, kind),
      inspector: json(inspector),
      owner_name: prev?.owner_name ?? "",
      owner_address: prev?.owner_address ?? "",
      owner_phone: prev?.owner_phone ?? "",
      previous_inspection_date: prev?.inspection_date ?? null,
      previous_defects: prev
        ? inheritedDefects({
            recommendations: runsToText(htmlToRuns(prev.recommendations_html)),
            conclusions: prev.conclusions,
            items: prevItems,
          })
        : "",
      tech: json(prev?.tech ?? EMPTY_TECH),
      hidden_tech: prev?.hidden_tech ?? [],
      construction_types: prev?.construction_types ?? [],
      conclusions: DEFAULT_CONCLUSIONS,
    })
    .select("id")
    .single();
  fail(error);
  if (!created) throw new Error("Nie udało się utworzyć protokołu");

  const elements =
    prevItems.length > 0
      ? prevItems.map((i) => ({ element: i.element, condition: i.condition as string, category: i.category ?? "Elementy budynku" }))
      : ELEMENT_GROUPS.flatMap((g) => g.elements.map((element) => ({ element, condition: "dobry", category: g.title })));
  const { error: itemsError } = await supabase.from("inspection_items").insert(
    elements.map((e, position) => ({ inspection_id: created.id, position, ...e })),
  );
  fail(itemsError);
  return created.id;
}

export async function updateInspection(id: string, patch: Partial<Inspection>): Promise<void> {
  const { data, error } = await supabase.from("inspections").update(inspectionRow(patch)).eq("id", id).select("id");
  fail(error);
  // Nothing updated means the server did not accept the change; keep it on the device.
  if (!data || data.length === 0) throw new Error("Serwer nie przyjął zmian w protokole");
}

export async function deleteInspection(id: string): Promise<void> {
  const { error } = await supabase.from("inspections").delete().eq("id", id);
  fail(error);
}

export async function upsertItem(inspectionId: string, id: string, patch: Partial<Item>): Promise<void> {
  const { photos, id: _id, ...rest } = patch;
  const { error } = await supabase.from("inspection_items").upsert(
    {
      id,
      inspection_id: inspectionId,
      ...rest,
      ...(photos !== undefined ? { photos: json(photos) } : {}),
    },
    { onConflict: "id" },
  );
  fail(error);
}

export async function deleteItem(id: string): Promise<void> {
  const { error } = await supabase.from("inspection_items").delete().eq("id", id);
  fail(error);
}

// ---------- saving through the device ----------

async function sendOp(op: Op): Promise<void> {
  switch (op.t) {
    case "inspection":
      return updateInspection(op.inspectionId, op.patch);
    case "item":
      return upsertItem(op.inspectionId, op.itemId, op.patch);
    case "itemDelete":
      return deleteItem(op.itemId);
    case "profile":
      return saveProfile(op.userId, op.inspector);
    case "buildingPhoto": {
      const { error } = await supabase
        .from("buildings")
        .update({ photo: op.photo ? JSON.stringify(op.photo) : null })
        .eq("id", op.buildingId);
      return fail(error);
    }
  }
}

/** Sends the changes waiting on this device. True when nothing is left to send. */
export function sync(): Promise<boolean> {
  return runSync(sendOp);
}

/** Saves protocol changes on the device first, then sends them when there is a connection. */
export async function saveChanges(ops: Op[]): Promise<void> {
  await enqueue(ops);
  void sync();
}

/** Writes every image of the protocol back, after compression was tightened. */
export function savePhotos(data: ProtocolData): Promise<void> {
  const { building, inspection, items } = data;
  return saveChanges([
    { t: "buildingPhoto", inspectionId: inspection.id, buildingId: building.id, photo: building.photo },
    {
      t: "inspection",
      inspectionId: inspection.id,
      patch: { signature: inspection.signature, attachments: inspection.attachments },
    },
    ...items.map((i): Op => ({ t: "item", inspectionId: inspection.id, itemId: i.id, patch: { photos: i.photos } })),
  ]);
}

// ---------- defect presets ----------

export interface Preset {
  id: string;
  text: string;
}

export function listPresets(): Promise<Preset[]> {
  return cachedRead("presets", fetchPresets);
}

async function fetchPresets(): Promise<Preset[]> {
  const { data, error } = await supabase
    .from("defect_presets")
    .select("id, text")
    .order("created_at", { ascending: false });
  fail(error);
  return data ?? [];
}

export async function addPreset(text: string): Promise<void> {
  const { error } = await supabase.from("defect_presets").insert({ text });
  fail(error);
}

export async function updatePreset(id: string, text: string): Promise<void> {
  const { error } = await supabase.from("defect_presets").update({ text }).eq("id", id);
  fail(error);
}

export async function deletePreset(id: string): Promise<void> {
  const { error } = await supabase.from("defect_presets").delete().eq("id", id);
  fail(error);
}
