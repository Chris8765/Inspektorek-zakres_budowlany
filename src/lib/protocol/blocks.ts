import {
  CONCLUSIONS_TITLE,
  CRITERIA_HEAD,
  CRITERIA_ROWS,
  CRITERIA_TITLE,
  DECLARATION,
  KIND_GENITIVE,
  legalBasis,
  RECOMMENDATIONS_STATEMENT,
  SCOPE_TITLE,
  scopeItems,
} from "./constants";
import { htmlToRuns, type Run } from "./richtext";
import { conclusionPoints, formatDate, nextInspectionText, groupItems, technicalRows } from "./rules";
import type { ProtocolData } from "./types";

export interface Img {
  data: string;
  w: number;
  h: number;
  caption?: string;
}

export type Block =
  | { t: "title"; text: string; sub?: string }
  | { t: "h"; text: string }
  | { t: "p"; runs: Run[] }
  | { t: "list"; items: string[] }
  | { t: "box"; runs: Run[]; title?: string; items?: string[]; numbered?: boolean }
  | { t: "kv"; rows: [string, string][] }
  | { t: "table"; head: string[]; rows: string[][]; widths: number[] }
  | { t: "images"; images: Img[]; cols: 1 | 2 }
  | { t: "signature"; image: Img | null; name: string }
  | { t: "pagebreak" };

const dash = (s: string) => (s.trim() === "" ? "—" : s);

/** The whole protocol as plain blocks. Preview, PDF and DOCX all render from this, so none of them can carry app branding. */
export function buildBlocks(data: ProtocolData): Block[] {
  const { building, inspection: p, items } = data;
  const blocks: Block[] = [];

  blocks.push({
    t: "title",
    text: `PROTOKÓŁ NR ${p.number}`,
    sub: `z okresowej ${KIND_GENITIVE[p.kind] ?? p.kind} kontroli stanu technicznego obiektu budowlanego`,
  });
  blocks.push({ t: "p", runs: [{ text: "Podstawa prawna: ", bold: true }, { text: legalBasis(p.kind) }] });
  blocks.push({
    t: "kv",
    rows: [
      ["Data kontroli", formatDate(p.inspection_date)],
      ["Data następnej kontroli", nextInspectionText(p.inspection_date, p.next_inspection_date, p.kind)],
      ["Rodzaj obiektu", dash(building.kind)],
      ["Adres obiektu", dash(building.address)],
    ],
  });
  if (building.photo) {
    blocks.push({ t: "images", images: [{ ...building.photo, caption: "Widok obiektu" }], cols: 1 });
  }
  blocks.push({ t: "box", title: SCOPE_TITLE, runs: [], items: scopeItems(p.kind), numbered: true });

  blocks.push({ t: "h", text: "Osoba przeprowadzająca kontrolę" });
  blocks.push({
    t: "kv",
    rows: [
      ["Imię i nazwisko", dash(p.inspector.full_name)],
      ["Nr uprawnień budowlanych", dash(p.inspector.license_no)],
      ["Nr członkowski", dash(p.inspector.membership_no)],
      ["Telefon", dash(p.inspector.phone)],
      ["E-mail", dash(p.inspector.email)],
    ],
  });

  blocks.push({ t: "h", text: "Zarządca / właściciel obiektu" });
  const owner: [string, string][] = [
    ["Imię i nazwisko lub nazwa", dash(p.owner_name)],
    ["Adres", dash(p.owner_address)],
  ];
  if (p.owner_phone.trim() !== "") owner.push(["Telefon", p.owner_phone]);
  blocks.push({ t: "kv", rows: owner });

  blocks.push({ t: "h", text: "Poprzednia kontrola" });
  blocks.push({
    t: "kv",
    rows: [
      ["Data poprzedniej kontroli", formatDate(p.previous_inspection_date)],
      ["Wnioski i usterki z poprzedniej kontroli", dash(p.previous_defects)],
      ["Zakres wykonanych robót remontowych", dash(p.repairs_done)],
      ["Wady i usterki zgłoszone przez użytkowników lokali", dash(p.reported_defects)],
      ["Zakres niewykonanych robót i nieusuniętych usterek", dash(p.unresolved)],
    ],
  });

  const techRows = technicalRows(p.tech, p.hidden_tech);
  if (techRows.length > 0) {
    blocks.push({ t: "h", text: "Dane techniczne budynku" });
    blocks.push({ t: "kv", rows: techRows });
  }
  blocks.push({ t: "kv", rows: [["Rodzaj konstrukcji", p.construction_types.join(", ") || "—"]] });

  blocks.push({ t: "h", text: "Ocena stanu technicznego elementów budynku" });
  for (const group of groupItems(items, p.kind).filter((g) => g.items.length > 0)) {
    blocks.push({ t: "h", text: group.title });
    blocks.push({ t: "table", head: ["Element budynku", "Stan techniczny", "Uwagi"], widths: [30, 20, 50],
      rows: group.items.map((i) => [dash(i.element), i.condition, dash(i.remarks)]) });
  }
  if (p.kind === "pięcioletni") {
    blocks.push({ t: "h", text: "Estetyka budynku" });
    blocks.push({ t: "table", head: ["Element", "Stan techniczny", "Uwagi"], widths: [30, 20, 50],
      rows: p.aesthetics.map((i) => [dash(i.element), i.condition, dash(i.remarks)]) });
  }

  blocks.push({ t: "h", text: CRITERIA_TITLE });
  blocks.push({ t: "table", head: CRITERIA_HEAD, widths: [20, 15, 65], rows: CRITERIA_ROWS });

  blocks.push({ t: "box", runs: [{ text: RECOMMENDATIONS_STATEMENT }] });
  const rec = htmlToRuns(p.recommendations_html);
  if (rec.length > 0) blocks.push({ t: "p", runs: rec });

  blocks.push({ t: "box", title: CONCLUSIONS_TITLE, runs: [], items: conclusionPoints(p.conclusions) });

  blocks.push({ t: "p", runs: [{ text: DECLARATION }] });
  blocks.push({ t: "signature", image: p.signature, name: p.inspector.full_name });

  const photos: Img[] = [];
  items.forEach((item) => {
    item.photos.forEach((ph, n) => {
      photos.push({
        data: ph.data,
        w: ph.w,
        h: ph.h,
        caption: `${item.element || "Element"} – zdjęcie ${n + 1}`,
      });
    });
  });
  if (photos.length > 0) {
    blocks.push({ t: "pagebreak" });
    blocks.push({ t: "h", text: "Dokumentacja fotograficzna" });
    blocks.push({ t: "images", images: photos, cols: 2 });
  }

  if (p.attachments.length > 0) {
    blocks.push({ t: "pagebreak" });
    blocks.push({ t: "h", text: "Załączniki" });
    blocks.push({
      t: "images",
      cols: 1,
      images: p.attachments.map((a) => ({
        data: a.data,
        w: a.w,
        h: a.h,
        ...(a.label ? { caption: a.label } : {}),
      })),
    });
  }
  return blocks;
}

export function protocolFileName(data: ProtocolData, ext: string): string {
  const num = data.inspection.number.replace(/[^\d]+/g, "-").replace(/^-|-$/g, "");
  const address = data.building.address.trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").replace(/\s+/g, " ").replace(/[. ]+$/g, "").slice(0, 150);
  return `${num || "kontroli"}_${address || "bez-adresu"}.${ext}`;
}
