import { Bold, Underline } from "lucide-react";
import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { sanitizeHtml } from "@/lib/protocol/richtext";

interface Props {
  value: string;
  onChange: (html: string) => void;
  label: string;
}

/** Mini editor: only bold and underline. */
export function RichTextEditor({ value, onChange, label }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const initial = useRef(value);

  useEffect(() => {
    if (ref.current) ref.current.innerHTML = sanitizeHtml(initial.current);
  }, []);

  const emit = () => {
    if (ref.current) onChange(sanitizeHtml(ref.current.innerHTML));
  };

  const run = (command: "bold" | "underline") => {
    ref.current?.focus();
    document.execCommand(command);
    emit();
  };

  return (
    <div className="rounded-md border">
      <div className="flex gap-1 border-b bg-muted p-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Pogrubienie"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => run("bold")}
        >
          <Bold />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Podkreślenie"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => run("underline")}
        >
          <Underline />
        </Button>
      </div>
      <div
        ref={ref}
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        contentEditable
        suppressContentEditableWarning
        onInput={emit}
        onBlur={emit}
        className="min-h-32 px-3 py-2 text-sm whitespace-pre-wrap outline-hidden focus-visible:ring-3 focus-visible:ring-ring/40"
      />
    </div>
  );
}
