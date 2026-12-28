import type { Block, Img } from "./blocks";
import { dataUrlToBytes } from "./images";
import type { Run } from "./richtext";

export async function buildDocx(blocks: Block[], title: string): Promise<Blob> {
  const {
    AlignmentType,
    BorderStyle,
    Document,
    ImageRun,
    Packer,
    PageBreak,
    Paragraph,
    Table,
    TableBorders,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
  } = await import("docx");

  type Child = InstanceType<typeof Paragraph> | InstanceType<typeof Table>;

  const textRuns = (runs: Run[], extra: { bold?: boolean; size?: number } = {}) => {
    const out: InstanceType<typeof TextRun>[] = [];
    for (const r of runs) {
      r.text.split("\n").forEach((part, i) => {
        out.push(
          new TextRun({
            text: part,
            ...(i > 0 ? { break: 1 } : {}),
            ...(r.bold || extra.bold ? { bold: true } : {}),
            ...(r.underline ? { underline: {} } : {}),
            ...(extra.size ? { size: extra.size } : {}),
          }),
        );
      });
    }
    return out;
  };

  const para = (
    runs: Run[],
    opts: { align?: "center" | "both" | "left"; bold?: boolean; size?: number; before?: number; after?: number; keepNext?: boolean } = {},
  ) =>
    new Paragraph({
      children: textRuns(runs, {
        ...(opts.bold ? { bold: true } : {}),
        ...(opts.size ? { size: opts.size } : {}),
      }),
      alignment:
        opts.align === "center"
          ? AlignmentType.CENTER
          : opts.align === "both"
            ? AlignmentType.BOTH
            : AlignmentType.LEFT,
      spacing: { before: opts.before ?? 60, after: opts.after ?? 60 },
      keepNext: opts.keepNext ?? false,
    });

  const cell = (children: Child[], widthPct: number) =>
    new TableCell({
      children,
      width: { size: widthPct, type: WidthType.PERCENTAGE },
      margins: { top: 50, bottom: 50, left: 80, right: 80 },
    });

  const imageParas = (img: Img, maxW: number, maxH: number): Child[] => {
    const scale = Math.min(maxW / img.w, maxH / img.h, 1.5);
    const out: Child[] = [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 80, after: 40 },
        children: [
          new ImageRun({
            type: "jpg",
            data: dataUrlToBytes(img.data),
            transformation: { width: Math.round(img.w * scale), height: Math.round(img.h * scale) },
          }),
        ],
      }),
    ];
    if (img.caption) out.push(para([{ text: img.caption }], { align: "center", size: 22, before: 0, after: 100 }));
    return out;
  };

  const children: Child[] = [];
  for (const b of blocks) {
    switch (b.t) {
      case "title":
        children.push(para([{ text: b.text }], { align: "center", bold: true, size: 22, after: 40 }));
        if (b.sub) children.push(para([{ text: b.sub }], { align: "center", size: 22, after: 200 }));
        break;
      case "h":
        children.push(para([{ text: b.text }], { bold: true, size: 22, before: 220, after: 80, keepNext: true }));
        break;
      case "p":
        children.push(para(b.runs, { align: "both", before: 80, after: 80 }));
        break;
      case "list":
        children.push(...b.items.map((text) => new Paragraph({ children: textRuns([{ text }]), bullet: { level: 0 }, alignment: AlignmentType.BOTH, spacing: { before: 60, after: 60 } })));
        break;
      case "box": {
        const inner: Child[] = [];
        if (b.title) inner.push(para([{ text: b.title }], { bold: true, keepNext: true }));
        if (b.runs.length) inner.push(para(b.runs, { align: "both" }));
        if (b.items) {
          inner.push(...b.items.map((text, index) => new Paragraph({
            children: textRuns([{ text: b.numbered ? `${index + 1}) ${text}` : text }]),
            ...(b.numbered ? {} : { bullet: { level: 0 } }),
            alignment: AlignmentType.BOTH,
            spacing: { before: 60, after: 60 },
          })));
        }
        const border = { style: BorderStyle.SINGLE, size: 6, color: "000000" };
        children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: { top: border, bottom: border, left: border, right: border }, rows: [new TableRow({ children: [cell(inner, 100)] })] }));
        children.push(para([{ text: "" }], { before: 0, after: 80 }));
        break;
      }
      case "kv":
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: b.rows.map(
              ([k, v]) =>
                new TableRow({
                  children: [cell([para([{ text: k, bold: true }])], 36), cell([para([{ text: v }])], 64)],
                }),
            ),
          }),
        );
        break;
      case "table":
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                tableHeader: true,
                children: b.head.map((h, i) =>
                  cell([para([{ text: h, bold: true }], { align: "center" })], b.widths[i] ?? 10),
                ),
              }),
              ...b.rows.map(
                (r) =>
                  new TableRow({
                    children: r.map((c, i) => cell([para([{ text: c }])], b.widths[i] ?? 10)),
                  }),
              ),
            ],
          }),
        );
        break;
      case "images":
        if (b.cols === 1) {
          for (const img of b.images) children.push(...imageParas(img, 620, 800));
        } else {
          const rows: InstanceType<typeof TableRow>[] = [];
          for (let i = 0; i < b.images.length; i += 2) {
            const a = b.images[i];
            const c = b.images[i + 1];
            if (!a) continue;
            rows.push(
              new TableRow({
                cantSplit: true,
                children: [
                  cell(imageParas(a, 300, 250), 50),
                  cell(c ? imageParas(c, 300, 250) : [para([{ text: "" }])], 50),
                ],
              }),
            );
          }
          children.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              borders: TableBorders.NONE,
              rows,
            }),
          );
        }
        break;
      case "signature": {
        const right = { align: "center" as const };
        const inner: Child[] = [];
        if (b.image) inner.push(...imageParas(b.image, 200, 80));
        else inner.push(para([{ text: "" }], { before: 500 }));
        inner.push(para([{ text: "................................................" }], right));
        inner.push(para([{ text: b.name || "podpis kontrolującego" }], { ...right, size: 22 }));
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: TableBorders.NONE,
            rows: [new TableRow({ children: [cell([para([{ text: "" }])], 55), cell(inner, 45)] })],
          }),
        );
        break;
      }
      case "pagebreak":
        children.push(new Paragraph({ children: [new PageBreak()] }));
        break;
    }
  }

  const doc = new Document({
    title,
    styles: { default: { document: { run: { font: "Times New Roman", size: 22 } } } },
    sections: [
      {
        properties: { page: { margin: { top: 850, bottom: 850, left: 850, right: 850 } } },
        children,
      },
    ],
  });
  return Packer.toBlob(doc);
}
