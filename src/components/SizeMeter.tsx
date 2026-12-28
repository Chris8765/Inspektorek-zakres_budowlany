import { LIMIT_BYTES } from "@/lib/protocol/constants";
import { formatMb } from "@/lib/protocol/size";
import { cn } from "@/lib/utils";

export function SizeMeter({ bytes, className }: { bytes: number; className?: string }) {
  const ratio = bytes / LIMIT_BYTES;
  const over = ratio > 1;
  const near = ratio > 0.9;
  return (
    <div
      className={cn("flex items-center gap-2 text-xs font-medium tabular-nums", className)}
      title="Szacowany rozmiar pliku protokołu"
    >
      <div className="h-2 w-20 overflow-hidden rounded-full border bg-background" aria-hidden="true">
        <div
          className={cn("h-full", over ? "bg-destructive" : near ? "bg-warning" : "bg-primary")}
          style={{ width: `${Math.min(100, Math.round(ratio * 100))}%` }}
        />
      </div>
      <span data-testid="size-meter" className={cn(over && "text-destructive")}>
        {formatMb(bytes)} / {formatMb(LIMIT_BYTES)} MB
      </span>
    </div>
  );
}
