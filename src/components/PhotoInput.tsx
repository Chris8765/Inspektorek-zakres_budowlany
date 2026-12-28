import { Camera, FolderOpen, Loader2 } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";

interface Props {
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  busy?: boolean;
  /** Label read by screen readers, e.g. the element the photos belong to. */
  label: string;
}

export function PhotoInput({ onFiles, multiple = false, busy = false, label }: Props) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const diskRef = useRef<HTMLInputElement>(null);

  const handle = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length > 0) onFiles(files);
  };

  return (
    <div className="flex flex-wrap gap-2">
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handle}
        aria-label={`${label} – aparat`}
      />
      <input
        ref={diskRef}
        type="file"
        accept="image/*"
        multiple={multiple}
        className="hidden"
        onChange={handle}
        aria-label={`${label} – z dysku`}
      />
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => cameraRef.current?.click()}>
        {busy ? <Loader2 className="animate-spin" /> : <Camera />} Aparat
      </Button>
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => diskRef.current?.click()}>
        <FolderOpen /> Z dysku
      </Button>
    </div>
  );
}
