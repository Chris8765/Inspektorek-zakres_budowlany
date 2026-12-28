import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import logoAsset from "@/assets/logo_1.jpg.asset.json";

/** Stand-in mark shown until the real logo file (public/logo_1.png) is added. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="var(--primary)" />
      <path d="M12 30 32 13l20 17v21H12z" fill="var(--primary-foreground)" />
      <path
        d="m23 38 7 7 12-14"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AppLogo({ className }: { className?: string }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);

  // The image can fail before React attaches onError, so check once after mount.
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, []);

  if (failed) return <LogoMark className={cn("h-10 w-10", className)} />;
  return (
    <img
      ref={ref}
      src={logoAsset.url}
      alt="Inspektorek + Zakres Budowlany"
      className={cn("h-10 w-auto object-contain", className)}
      onError={() => setFailed(true)}
    />
  );
}
