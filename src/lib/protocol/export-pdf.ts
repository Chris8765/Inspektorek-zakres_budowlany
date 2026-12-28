import normalFont from "@/assets/Times.ttf.asset.json";
import boldFont from "@/assets/Timesbd.ttf.asset.json";
import italicFont from "@/assets/Timesi.ttf.asset.json";
import boldItalicFont from "@/assets/Timesbi.ttf.asset.json";
import type { Block, Img } from "./blocks";
import type { Run } from "./richtext";

type Node = Record<string, unknown>;

const runsToText = (runs: Run[]) =>
  runs.map((r) => ({
    text: r.text,
    ...(r.bold ? { bold: true } : {}),
    ...(r.underline ? { decoration: "underline" } : {}),
  }));

const TABLE_LAYOUT = {
  hLineWidth: () => 0.7,
  vLineWidth: () => 0.7,
  hLineColor: () => "#000000",
  vLineColor: () => "#000000",
  paddingTop: () => 3,
  paddingBottom: () => 3,
};

function imageNode(img: Img, maxW: number, maxH: number): Node {
  const stack: Node[] = [{ image: img.data, fit: [maxW, maxH], alignment: "center" }];
  if (img.caption) {
    stack.push({ text: img.caption, fontSize: 11, alignment: "center", margin: [0, 3, 0, 0] });
  }
  return { stack, margin: [0, 4, 0, 8], unbreakable: true };
}

function toContent(blocks: Block[]): Node[] {
  const out: Node[] = [];
  let breakNext = false;
  const add = (n: Node) => {
    if (breakNext) {
      n["pageBreak"] = "before";
      breakNext = false;
    }
    out.push(n);
  };
  for (const b of blocks) {
    switch (b.t) {
      case "title":
        add({ text: b.text, fontSize: 11, bold: true, alignment: "center" });
        if (b.sub) out.push({ text: b.sub, fontSize: 11, alignment: "center", margin: [0, 2, 0, 10] });
        break;
      case "h":
        add({ text: b.text, headlineLevel: 1, bold: true, fontSize: 11, margin: [0, 10, 0, 4] });
        break;
      case "p":
        add({ text: runsToText(b.runs), alignment: "justify", margin: [0, 4, 0, 4] });
        break;
      case "list":
        add({ ul: b.items.map((text) => ({ text, alignment: "justify" })), margin: [0, 4, 0, 4] });
        break;
      case "box": {
        const stack: Node[] = [];
        if (b.title) stack.push({ text: b.title, bold: true, margin: [0, 0, 0, 6] });
        if (b.runs.length) stack.push({ text: runsToText(b.runs), alignment: "justify" });
        if (b.items?.length) {
          if (b.numbered) {
            stack.push({ stack: b.items.map((text, index) => ({ text: `${index + 1}) ${text}`, alignment: "justify", margin: [0, 0, 0, 2] })) });
          } else {
            stack.push({ ul: b.items.map((text) => ({ text, alignment: "justify" })) });
          }
        }
        add({ table: { widths: ["*"], body: [[{ stack, margin: [6, 5, 6, 5] }]] }, layout: TABLE_LAYOUT, margin: [0, 8, 0, 8] });
        break;
      }
      case "kv":
        add({
          table: {
            widths: ["36%", "*"],
            body: b.rows.map(([k, v]) => [{ text: k, bold: true }, { text: v }]),
          },
          layout: TABLE_LAYOUT,
          margin: [0, 2, 0, 4],
        });
        break;
      case "table":
        add({
          table: {
            headerRows: 1,
            widths: b.widths.map((w) => `${w}%`),
            body: [
              b.head.map((h) => ({ text: h, bold: true, alignment: "center" })),
              ...b.rows.map((r) => r.map((c) => ({ text: c }))),
            ],
          },
          layout: TABLE_LAYOUT,
          margin: [0, 2, 0, 4],
        });
        break;
      case "images":
        if (b.cols === 1) {
          for (const img of b.images) add(imageNode(img, 500, 640));
        } else {
          const rows: Node[][] = [];
          for (let i = 0; i < b.images.length; i += 2) {
            const a = b.images[i];
            const c = b.images[i + 1];
            if (!a) continue;
            rows.push([imageNode(a, 245, 200), c ? imageNode(c, 245, 200) : { text: "" }]);
          }
          add({ table: { widths: ["50%", "50%"], body: rows, dontBreakRows: true }, layout: "noBorders" });
        }
        break;
      case "signature": {
        const stack: Node[] = [];
        if (b.image) stack.push({ image: b.image.data, fit: [170, 70], alignment: "center" });
        else stack.push({ text: " ", margin: [0, 30, 0, 0] });
        stack.push({ text: "......................................................", alignment: "center" });
        stack.push({ text: b.name || "podpis kontrolującego", fontSize: 11, alignment: "center" });
        add({
          columns: [{ width: "*", text: "" }, { width: 220, stack }],
          margin: [0, 14, 0, 0],
          unbreakable: true,
        });
        break;
      }
      case "pagebreak":
        breakNext = true;
        break;
    }
  }
  const criteriaIndex = out.findIndex((node) => typeof node["text"] === "string" && node["text"].startsWith("Kryteria ogólne"));
  const heading = out[criteriaIndex];
  const table = out[criteriaIndex + 1];
  if (criteriaIndex >= 0 && heading && table) {
    out.splice(criteriaIndex, 2, { stack: [heading, table], unbreakable: true });
  }
  return out;
}

export async function buildPdf(blocks: Block[], title: string): Promise<Blob> {
  const pdfMakeMod = await import("pdfmake/build/pdfmake");
  const pdfMake = (pdfMakeMod as unknown as { default?: unknown }).default ?? pdfMakeMod;
  const vfs: Record<string, string> = {};
  const fontAssets = { normal: normalFont, bold: boldFont, italics: italicFont, bolditalics: boldItalicFont };
  await Promise.all(Object.entries(fontAssets).map(async ([key, asset]) => {
    const response = await fetch(asset.url);
    if (!response.ok) throw new Error("Nie udało się wczytać czcionki Times New Roman");
    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    vfs[`${key}.ttf`] = btoa(binary);
  }));
  const fontDefs = { TimesNewRoman: { normal: "normal.ttf", bold: "bold.ttf", italics: "italics.ttf", bolditalics: "bolditalics.ttf" } };
  const maker = pdfMake as {
    createPdf: (
      doc: unknown,
      layouts?: unknown,
      fontDefs?: unknown,
      vfs?: unknown,
    ) => { getBlob: (cb: (b: Blob) => void) => void };
  };
  const doc = {
    pageSize: "A4",
    pageMargins: [42, 42, 42, 46],
    info: { title },
    defaultStyle: { font: "TimesNewRoman", fontSize: 11, lineHeight: 1.2 },
    footer: (page: number, pages: number) => ({
      text: `${page} / ${pages}`,
      alignment: "center",
      fontSize: 11,
      margin: [0, 14, 0, 0],
    }),
    content: toContent(blocks),
  };
  return new Promise<Blob>((resolve, reject) => {
    try {
      maker.createPdf(doc, undefined, fontDefs, vfs).getBlob((blob) => resolve(blob));
    } catch (e) {
      reject(e instanceof Error ? e : new Error("Nie udało się utworzyć pliku PDF"));
    }
  });
}
