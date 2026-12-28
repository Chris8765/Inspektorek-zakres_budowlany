import type { Inspection, Inspector, Item, Photo, ProtocolData } from "@/lib/protocol/types";

/** One change waiting to be sent. Changes to the same record collapse into one entry. */
export type Op =
  | { t: "inspection"; inspectionId: string; patch: Partial<Inspection> }
  | { t: "item"; inspectionId: string; itemId: string; patch: Partial<Item> }
  | { t: "itemDelete"; inspectionId: string; itemId: string }
  | { t: "buildingPhoto"; inspectionId: string; buildingId: string; photo: Photo | null }
  | { t: "profile"; userId: string; inspector: Inspector };

export function opKey(op: Op): string {
  switch (op.t) {
    case "inspection":
      return `i:${op.inspectionId}`;
    case "item":
    case "itemDelete":
      return `it:${op.itemId}`;
    case "buildingPhoto":
      return `b:${op.buildingId}`;
    case "profile":
      return "p";
  }
}

/** Combines two changes to the same record; the newer one wins field by field. */
export function mergeOps(older: Op | undefined, newer: Op): Op {
  if (!older) return newer;
  if (older.t === "inspection" && newer.t === "inspection") {
    return { ...newer, patch: { ...older.patch, ...newer.patch } };
  }
  if (older.t === "item" && newer.t === "item") {
    return { ...newer, patch: { ...older.patch, ...newer.patch } };
  }
  return newer;
}

/** The protocol as the inspector left it: the last downloaded copy plus changes not sent yet. */
export function applyOps(base: ProtocolData, ops: Op[]): ProtocolData {
  let { building, inspection, items } = base;
  for (const op of ops) {
    if (op.t === "profile" || op.inspectionId !== inspection.id) continue;
    if (op.t === "inspection") {
      inspection = { ...inspection, ...op.patch, id: inspection.id, building_id: inspection.building_id };
    } else if (op.t === "buildingPhoto") {
      if (op.buildingId === building.id) building = { ...building, photo: op.photo };
    } else if (op.t === "itemDelete") {
      items = items.filter((i) => i.id !== op.itemId);
    } else if (items.some((i) => i.id === op.itemId)) {
      items = items.map((i) => (i.id === op.itemId ? { ...i, ...op.patch, id: i.id } : i));
    } else {
      const added: Item = {
        position: items.length,
        element: "",
        condition: "dobry",
        remarks: "",
        photos: [],
        ...op.patch,
        id: op.itemId,
      };
      items = [...items, added];
    }
  }
  return { building, inspection, items };
}
