import { useAppSession } from "@/lib/offline/use-session";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, FileText, FileType2, Loader2, Printer, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { ProtocolDocument } from "@/components/ProtocolDocument";
import { SizeMeter } from "@/components/SizeMeter";
import { Button } from "@/components/ui/button";
import { buildBlocks, protocolFileName } from "@/lib/protocol/blocks";
import { LIMIT_BYTES } from "@/lib/protocol/constants";
import { getProtocol, savePhotos } from "@/lib/protocol/data";
import { deliverFile } from "@/lib/protocol/download";
import { allPhotos, photosBytes, replacePhotos, squeezeToBudget } from "@/lib/protocol/size";
import type { ProtocolData } from "@/lib/protocol/types";

// The title is neutral on purpose: browsers print the page title in the page header.
export const Route = createFileRoute("/_authenticated/protokoly/$inspectionId/podglad")({
  head: () => ({
    meta: [
      { title: "Protokół kontroli" },
      { name: "description", content: "Podgląd protokołu okresowej kontroli budynku." },
      { property: "og:title", content: "Protokół kontroli" },
      { property: "og:description", content: "Podgląd protokołu okresowej kontroli budynku." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PreviewPage,
});

interface Files {
  pdf: Blob;
  docx: Blob;
}

async function generate(data: ProtocolData): Promise<Files> {
  const blocks = buildBlocks(data);
  const title = `Protokół nr ${data.inspection.number}`;
  const [{ buildPdf }, { buildDocx }] = await Promise.all([
    import("@/lib/protocol/export-pdf"),
    import("@/lib/protocol/export-docx"),
  ]);
  const [pdf, docx] = await Promise.all([buildPdf(blocks, title), buildDocx(blocks, title)]);
  return { pdf, docx };
}

function PreviewPage() {
  const { inspectionId } = Route.useParams();
  const session = useAppSession();
  const query = useQuery({
    queryKey: ["protocol", inspectionId],
    queryFn: () => getProtocol(inspectionId),
    enabled: !!session,
    staleTime: 0,
    gcTime: 0,
  });
  const [data, setData] = useState<ProtocolData | null>(null);
  const [files, setFiles] = useState<Files | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [tooBig, setTooBig] = useState(false);

  useEffect(() => {
    const loaded = query.data;
    if (!loaded) return;
    let cancelled = false;
    setFiles(null);
    setFailed(null);
    setTooBig(false);
    void (async () => {
      try {
        let current = loaded;
        let out = await generate(current);
        let squeezed = false;
        // Keep tightening compression until both files fit in 5 MB.
        for (let round = 0; round < 4; round++) {
          const biggest = Math.max(out.pdf.size, out.docx.size);
          if (biggest <= LIMIT_BYTES) break;
          const photos = photosBytes(allPhotos(current));
          const budget = Math.floor(photos * ((LIMIT_BYTES * 0.93) / biggest));
          const { replaced } = await squeezeToBudget(current, budget);
          if (replaced.size === 0) break;
          current = replacePhotos(current, replaced);
          squeezed = true;
          out = await generate(current);
        }
        if (cancelled) return;
        if (squeezed) {
          await savePhotos(current);
          toast.warning("Przekroczono limit 5 MB – zdjęcia zostały mocniej skompresowane.");
        }
        setData(current);
        setFiles(out);
        setTooBig(Math.max(out.pdf.size, out.docx.size) > LIMIT_BYTES);
      } catch (e) {
        if (!cancelled) {
          setData(loaded);
          setFailed(e instanceof Error ? e.message : "Nie udało się przygotować plików");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [query.data]);

  const shown = data ?? query.data ?? null;
  const blocks = useMemo(() => (shown ? buildBlocks(shown) : []), [shown]);

  if (query.isError) {
    return (
      <p role="alert" className="rounded-md border border-destructive p-4 text-sm">
        Nie udało się wczytać protokołu.
      </p>
    );
  }
  if (query.data === undefined) return <p className="text-sm text-muted-foreground">Wczytywanie…</p>;
  if (query.data === null || !shown) {
    return (
      <div className="grid gap-3">
        <p>Nie znaleziono protokołu.</p>
        <Link to="/budynki" className="text-primary underline">
          Wróć do kartoteki
        </Link>
      </div>
    );
  }

  const biggest = files ? Math.max(files.pdf.size, files.docx.size) : 0;

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 rounded-lg border bg-card p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center print:hidden">
        <div className="grid gap-1">
          <Link
            to="/protokoly/$inspectionId"
            params={{ inspectionId }}
            className="inline-flex items-center gap-1 text-sm font-medium text-primary"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> Wróć do edycji
          </Link>
          {files ? (
            <SizeMeter bytes={biggest} />
          ) : failed ? (
            <span role="alert" className="text-xs text-destructive">
              {failed}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Loader2 className="size-3 animate-spin" aria-hidden="true" /> Przygotowywanie plików…
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!files || tooBig}
            onClick={() => {
              if (files && !tooBig) void deliverFile(files.pdf, protocolFileName(shown, "pdf"));
            }}
          >
            <FileText /> Pobierz PDF
          </Button>
          <Button
            disabled={!files || tooBig}
            onClick={() => {
              if (files && !tooBig) void deliverFile(files.docx, protocolFileName(shown, "docx"));
            }}
          >
            <FileType2 /> Pobierz Word
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer /> Drukuj
          </Button>
        </div>
        {tooBig ? (
          <p role="alert" className="flex items-start gap-2 text-sm sm:col-span-2">
            <TriangleAlert className="size-4 shrink-0 text-destructive" aria-hidden="true" />
            Plik przekracza 5 MB mimo najmocniejszej kompresji. Usuń część zdjęć lub załączników.
          </p>
        ) : null}
      </div>

      <div className="overflow-x-auto rounded-lg border bg-secondary p-2 sm:p-6 print:overflow-visible print:rounded-none print:border-0 print:bg-background print:p-0">
        <div className="border bg-background print:border-0">
          <ProtocolDocument blocks={blocks} />
        </div>
      </div>
    </div>
  );
}
