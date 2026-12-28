import { ELEMENT_GROUPS, ENVIRONMENT_GROUP_TITLE, TECH_FIELDS } from "./constants";
import type { InspectionKind, Item, Tech } from "./types";

export function conclusionPoints(text: string): string[] {
  return text.split("\n").map((line) => line.replace(/^\s*[-*•]\s*/, "").trim()).filter(Boolean);
}

export function canHideTech(tech: Tech, key: keyof Tech): boolean {
  return tech[key].trim() === "";
}

export function technicalRows(tech: Tech, hidden: string[]): [string, string][] {
  return TECH_FIELDS.filter(([key]) => !hidden.includes(key) || !canHideTech(tech, key))
    .map(([key, label]) => [label, tech[key].trim() === "" ? "—" : tech[key]]);
}

export function groupItems(items: Item[], kind: InspectionKind): { title: string; items: Item[] }[] {
  const titles = [...new Set([...ELEMENT_GROUPS.map((g) => g.title), ...items.map((i) => i.category || "Elementy budynku")])]
    .filter((title) => kind === "pięcioletni" || title !== ENVIRONMENT_GROUP_TITLE);
  return titles.map((title) => ({ title, items: items.filter((i) => (i.category || "Elementy budynku") === title) }));
}

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split("-").map((x) => Number(x));
  return [y ?? 1970, m ?? 1, d ?? 1];
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Next inspection date.
 * roczny: +1 year, pięcioletni: +5 years, both rounded up to the full month (last day).
 * półroczny: January–June → November this year; July–December → April next year.
 */
export function nextInspectionDate(dateIso: string, kind: InspectionKind): string {
  const [y, m] = parts(dateIso);
  if (kind === "półroczny") {
    return m <= 6 ? `${y}-11-30` : `${y + 1}-04-30`;
  }
  const ny = y + (kind === "pięcioletni" ? 5 : 1);
  return `${ny}-${pad(m)}-${pad(daysInMonth(ny, m))}`;
}

/** Suffix "/MM/YYYY" shared by all protocols of the month of the given date. */
export function numberSuffix(dateIso: string): string {
  const [y, m] = parts(dateIso);
  return `/${pad(m)}/${y}`;
}

/** Protocol number `n/MM/YYYY`; n restarts from 1 every month. */
export function nextProtocolNumber(existing: string[], dateIso: string): string {
  const suffix = numberSuffix(dateIso);
  let max = 0;
  for (const num of existing) {
    if (!num.endsWith(suffix)) continue;
    const head = num.slice(0, -suffix.length);
    if (/^\d+$/.test(head)) max = Math.max(max, Number(head));
  }
  return `${max + 1}${suffix}`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = parts(iso);
  return `${pad(d)}.${pad(m)}.${y}`;
}

/** Text carried over to "Poprzednia kontrola" of the next protocol. */
export function inheritedDefects(prev: {
  recommendations: string;
  conclusions: string;
  items: { element: string; remarks: string }[];
}): string {
  const lines: string[] = [];
  const defects = prev.items.filter((i) => i.remarks.trim() !== "");
  if (defects.length > 0) {
    lines.push("Usterki stwierdzone podczas poprzedniej kontroli:");
    for (const i of defects) lines.push(`- ${i.element || "Element"}: ${i.remarks.trim()}`);
  }
  if (prev.recommendations.trim() !== "") {
    if (lines.length > 0) lines.push("");
    lines.push("Zalecenia pokontrolne:");
    lines.push(prev.recommendations.trim());
  }
  if (prev.conclusions.trim() !== "") {
    if (lines.length > 0) lines.push("");
    lines.push("Wnioski pokontrolne:");
    lines.push(prev.conclusions.trim());
  }
  return lines.join("\n");
}

/** All inspection deadlines show only month.year (e.g. 12.2027). */
export function formatNextDate(iso: string | null | undefined, _kind: InspectionKind): string {
  if (!iso) return "—";
  const [y, m] = parts(iso);
  return `${pad(m)}.${y}`;
}

/** "YYYY-MM" from a month input → last day of that month as ISO date. */
export function monthToIso(month: string): string {
  const [y, m] = parts(`${month}-01`);
  return `${y}-${pad(m)}-${pad(daysInMonth(y, m))}`;
}

/** Combined inspections show both deadlines, based on the inspection date. */
export function nextInspectionText(date: string, next: string | null, kind: InspectionKind): string {
  if (kind !== "pięcioletni") return formatNextDate(next, kind);
  return (["roczny", "pięcioletni"] as const).map((k) => {
    const [year, month] = parts(nextInspectionDate(date, k));
    return `${k === "roczny" ? "roczna" : "pięcioletnia"}: ${pad(month)} ${year}`;
  }).join("\n");
}
