import { CircleCheck, CloudUpload, HardDrive, LoaderCircle } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { getServerSyncState, getSyncState, subscribeSync } from "@/lib/offline/sync";
import { cn } from "@/lib/utils";

/**
 * Where the inspector's changes are: on the device, on their way, or on the server.
 * Part of the app's own screens only; it is never rendered inside the protocol.
 */
export function SyncBadge({
  dirty = false,
  announceErrors = false,
  className,
}: {
  dirty?: boolean;
  announceErrors?: boolean;
  className?: string;
}) {
  const { status, error } = useSyncExternalStore(subscribeSync, getSyncState, getServerSyncState);

  useEffect(() => {
    if (announceErrors && error) toast.error(`Zmiany są zapisane lokalnie, ale nie zostały wysłane: ${error}`);
  }, [announceErrors, error]);

  const view = dirty
    ? { Icon: LoaderCircle, label: "Zapisywanie…", tone: "text-muted-foreground" }
    : status === "sending"
      ? { Icon: CloudUpload, label: "Wysyłanie…", tone: "text-foreground" }
      : status === "local"
        ? { Icon: HardDrive, label: "Zapisano lokalnie", tone: "text-foreground" }
        : { Icon: CircleCheck, label: "Wysłano", tone: "text-primary" };

  return (
    <span
      role="status"
      data-testid="sync-status"
      data-sync={dirty ? "saving" : status}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap print:hidden",
        view.tone,
        className,
      )}
    >
      <view.Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {view.label}
    </span>
  );
}
