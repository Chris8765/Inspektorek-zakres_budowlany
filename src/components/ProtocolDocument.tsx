import type { Block, Img } from "@/lib/protocol/blocks";
import type { Run } from "@/lib/protocol/richtext";

function Runs({ runs }: { runs: Run[] }) {
  return (
    <>
      {runs.map((r, i) => (
        <span
          key={i}
          className={`${r.bold ? "font-bold" : ""} ${r.underline ? "underline" : ""}`}
        >
          {r.text}
        </span>
      ))}
    </>
  );
}

function Figure({ img, tall }: { img: Img; tall: boolean }) {
  return (
    <figure className="break-inside-avoid text-center">
      <img
        src={img.data}
        alt={img.caption ?? ""}
        className={`mx-auto w-auto max-w-full object-contain ${tall ? "max-h-[230mm]" : "max-h-64"}`}
      />
      {img.caption ? <figcaption className="mt-1 text-[11px]">{img.caption}</figcaption> : null}
    </figure>
  );
}

const cellCls = "border border-foreground px-2 py-1 align-top whitespace-pre-wrap";

/**
 * The clean protocol. It renders only the given blocks: no app logo, no app name.
 */
export function ProtocolDocument({ blocks }: { blocks: Block[] }) {
  return (
    <article
      data-testid="protocol-document"
      className="protocol-document mx-auto w-full max-w-[210mm] bg-background p-5 leading-snug text-foreground sm:p-10 print:max-w-none print:p-0"
    >
      {blocks.map((b, i) => {
        switch (b.t) {
          case "title":
            return (
              <header key={i} className="mb-4 text-center">
                <h1 className="text-xl font-bold">{b.text}</h1>
                {b.sub ? <p className="mt-1 text-sm">{b.sub}</p> : null}
              </header>
            );
          case "h":
            return (
              <h2 key={i} className="mt-4 mb-1.5 break-after-avoid text-sm font-bold">
                {b.text}
              </h2>
            );
          case "p":
            return (
              <p key={i} className="my-2 text-justify whitespace-pre-wrap">
                <Runs runs={b.runs} />
              </p>
            );
          case "box":
            return <section key={i} data-testid="protocol-box" className="my-3 border border-foreground p-3">
              {b.title ? <h2 className="mb-2 font-bold break-after-avoid">{b.title}</h2> : null}
              {b.runs.length > 0 ? <p className="text-justify whitespace-pre-wrap"><Runs runs={b.runs} /></p> : null}
              {b.items ? (b.numbered ? (
                <ol className="list-none space-y-1">
                  {b.items.map((text, n) => <li key={n} className="text-justify">{n + 1}) {text}</li>)}
                </ol>
              ) : (
                <ul className="list-disc space-y-1 pl-5">{b.items.map((text, n) => <li key={n} className="text-justify">{text}</li>)}</ul>
              )) : null}
            </section>;
          case "kv":
            return (
              <table key={i} className="my-1.5 w-full table-fixed border-collapse">
                <tbody>
                  {b.rows.map(([k, v], r) => (
                    <tr key={r} className="break-inside-avoid">
                      <th scope="row" className={`${cellCls} w-[36%] text-left font-bold`}>
                        {k}
                      </th>
                      <td className={cellCls}>{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            );
          case "list":
            return <ul key={i} className="my-2 list-disc space-y-1 pl-5">{b.items.map((text, n) => <li key={n} className="text-justify">{text}</li>)}</ul>;
          case "table":
            return (
              <table key={i} className="my-1.5 w-full table-fixed border-collapse">
                <thead>
                  <tr>
                    {b.head.map((h, c) => (
                      <th
                        key={c}
                        scope="col"
                        className={`${cellCls} text-center font-bold`}
                        style={{ width: `${b.widths[c] ?? 10}%` }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.rows.map((row, r) => (
                    <tr key={r} className="break-inside-avoid">
                      {row.map((c, ci) => (
                        <td key={ci} className={`${cellCls} break-words`}>
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            );
          case "images":
            return (
              <div key={i} className={`my-3 grid gap-4 ${b.cols === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
                {b.images.map((img, n) => (
                  <Figure key={n} img={img} tall={b.cols === 1} />
                ))}
              </div>
            );
          case "signature":
            return (
              <div key={i} className="mt-6 flex break-inside-avoid justify-end">
                <div className="w-60 text-center">
                  {b.image ? (
                    <img src={b.image.data} alt="Podpis" className="mx-auto max-h-20 object-contain" />
                  ) : (
                    <div className="h-14" />
                  )}
                  <div className="border-t border-dotted border-foreground pt-1 text-[11px]">
                    {b.name || "podpis kontrolującego"}
                  </div>
                </div>
              </div>
            );
          case "pagebreak":
            return <div key={i} className="mt-8 break-before-page" />;
        }
      })}
    </article>
  );
}
