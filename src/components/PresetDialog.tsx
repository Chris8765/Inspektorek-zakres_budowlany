import { useAppSession } from "@/lib/offline/use-session";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { BUILT_IN_PRESETS } from "@/lib/protocol/constants";
import { addPreset, deletePreset, listPresets, updatePreset } from "@/lib/protocol/data";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (text: string) => void;
}

export function PresetDialog({ open, onOpenChange, onPick }: Props) {
  const session = useAppSession();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);

  const presets = useQuery({ queryKey: ["presets"], queryFn: listPresets, enabled: !!session && open });
  const onDone = () => qc.invalidateQueries({ queryKey: ["presets"] });
  const onError = (e: Error) => toast.error(e.message);
  const add = useMutation({ mutationFn: addPreset, onSuccess: onDone, onError });
  const remove = useMutation({ mutationFn: deletePreset, onSuccess: onDone, onError });
  const update = useMutation({
    mutationFn: (v: { id: string; text: string }) => updatePreset(v.id, v.text),
    onSuccess: onDone,
    onError,
  });

  const q = search.trim().toLowerCase();
  const match = (t: string) => q === "" || t.toLowerCase().includes(q);
  const pick = (text: string) => {
    onPick(text);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Słownik usterek</DialogTitle>
          <DialogDescription>
            Wybierz opis, aby dopisać go do uwag. Po wstawieniu możesz go dowolnie zmienić.
          </DialogDescription>
        </DialogHeader>

        <Input placeholder="Szukaj w słowniku…" value={search} onChange={(e) => setSearch(e.target.value)} />

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const text = draft.trim();
            if (text === "") return;
            add.mutate(text);
            setDraft("");
          }}
        >
          <Input
            placeholder="Dodaj własny opis usterki…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            aria-label="Nowy opis usterki"
          />
          <Button type="submit" disabled={draft.trim() === "" || add.isPending}>
            <Plus /> Dodaj
          </Button>
        </form>

        {presets.isError ? (
          <p className="text-sm text-destructive">Nie udało się wczytać własnych opisów.</p>
        ) : null}

        <ul className="divide-y divide-foreground/15 rounded-md border">
          {(presets.data ?? []).filter((p) => match(p.text)).map((p) => (
            <li key={p.id} className="flex items-center gap-1 p-1.5">
              {editing?.id === p.id ? (
                <>
                  <Input
                    value={editing.text}
                    onChange={(e) => setEditing({ id: p.id, text: e.target.value })}
                    aria-label="Edytuj opis usterki"
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Zapisz opis"
                    onClick={() => {
                      if (editing.text.trim() !== "") update.mutate(editing);
                      setEditing(null);
                    }}
                  >
                    <Check />
                  </Button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="min-w-0 flex-1 rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
                    onClick={() => pick(p.text)}
                  >
                    {p.text} <span className="text-xs text-primary">(własny)</span>
                  </button>
                  <Button size="icon" variant="ghost" aria-label="Edytuj opis" onClick={() => setEditing(p)}>
                    <Pencil />
                  </Button>
                  <Button size="icon" variant="ghost" aria-label="Usuń opis" onClick={() => remove.mutate(p.id)}>
                    <Trash2 />
                  </Button>
                </>
              )}
            </li>
          ))}
          {BUILT_IN_PRESETS.filter(match).map((text) => (
            <li key={text} className="p-1.5">
              <button
                type="button"
                className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
                onClick={() => pick(text)}
              >
                {text}
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
