export interface Run {
  text: string;
  bold?: boolean;
  underline?: boolean;
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const BLOCK = new Set(["DIV", "P", "LI", "UL", "OL", "H1", "H2", "H3"]);

/** Reads editor HTML into plain runs; only bold, underline and line breaks survive. Browser only. */
export function htmlToRuns(html: string): Run[] {
  if (!html || typeof DOMParser === "undefined") return html ? [{ text: html.replace(/<[^>]*>/g, "") }] : [];
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const runs: Run[] = [];
  const push = (text: string, bold: boolean, underline: boolean) => {
    if (text === "") return;
    const last = runs[runs.length - 1];
    if (last && !!last.bold === bold && !!last.underline === underline) {
      last.text += text;
      return;
    }
    runs.push({ text, ...(bold ? { bold } : {}), ...(underline ? { underline } : {}) });
  };
  const hasContent = () => runs.length > 0;
  const endsWithBreak = () => {
    const last = runs[runs.length - 1];
    return !last || last.text.endsWith("\n");
  };
  const walk = (node: Node, bold: boolean, underline: boolean) => {
    if (node.nodeType === 3) {
      push((node.textContent ?? "").replace(/\u00a0/g, " "), bold, underline);
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as HTMLElement;
    const tag = el.tagName;
    if (tag === "BR") {
      push("\n", false, false);
      return;
    }
    if (tag === "SCRIPT" || tag === "STYLE") return;
    const weight = el.style.fontWeight;
    const b = bold || tag === "B" || tag === "STRONG" || weight === "bold" || Number(weight) >= 600;
    const u =
      underline ||
      tag === "U" ||
      el.style.textDecoration.includes("underline") ||
      el.style.textDecorationLine.includes("underline");
    const block = BLOCK.has(tag);
    if (block && hasContent() && !endsWithBreak()) push("\n", false, false);
    el.childNodes.forEach((c) => walk(c, b, u));
    if (block && hasContent() && !endsWithBreak()) push("\n", false, false);
  };
  const root = doc.body.firstElementChild;
  root?.childNodes.forEach((c) => walk(c, false, false));
  const last = runs[runs.length - 1];
  if (last) {
    last.text = last.text.replace(/\n+$/, "");
    if (last.text === "") runs.pop();
  }
  return runs;
}

export function runsToHtml(runs: Run[]): string {
  return runs
    .map((r) => {
      let s = esc(r.text).replace(/\n/g, "<br>");
      if (r.underline) s = `<u>${s}</u>`;
      if (r.bold) s = `<b>${s}</b>`;
      return s;
    })
    .join("");
}

export function sanitizeHtml(html: string): string {
  return runsToHtml(htmlToRuns(html));
}

export function runsToText(runs: Run[]): string {
  return runs.map((r) => r.text).join("");
}
