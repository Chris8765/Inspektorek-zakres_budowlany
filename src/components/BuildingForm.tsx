import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field } from "@/components/Field";
import { PhotoInput } from "@/components/PhotoInput";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BUILDING_KINDS } from "@/lib/protocol/constants";
import { saveBuilding } from "@/lib/protocol/data";
import { fileToPhoto } from "@/lib/protocol/images";
import type { Building, Photo } from "@/lib/protocol/types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  building?: Building;
  onSaved?: (id: string) => void;
}

export function BuildingForm({ open, onOpenChange, building, onSaved }: Props) {
  const qc = useQueryClient();
  const [kind, setKind] = useState(building?.kind ?? "");
  const [address, setAddress] = useState(building?.address ?? "");
  const [photo, setPhoto] = useState<Photo | null>(building?.photo ?? null);
  const [busy, setBusy] = useState(false);

  const save = useMutation({
    mutationFn: () =>
      saveBuilding({ ...(building ? { id: building.id } : {}), kind: kind.trim(), address: address.trim(), photo }),
    onSuccess: async (id) => {
      await qc.invalidateQueries({ queryKey: ["buildings"] });
      await qc.invalidateQueries({ queryKey: ["building", id] });
      toast.success("Zapisano budynek");
      onOpenChange(false);
      onSaved?.(id);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const addPhoto = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setBusy(true);
    try {
      setPhoto(await fileToPhoto(file, 1200, 0.72));
    } catch {
      toast.error("Nie udało się wczytać zdjęcia");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{building ? "Edytuj budynek" : "Nowy budynek"}</DialogTitle>
          <DialogDescription>Rodzaj, adres i zdjęcie główne obiektu.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <Field label="Rodzaj budynku">
            <Input
              list="building-kinds"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              placeholder="np. Budynek mieszkalny wielorodzinny"
              required
              maxLength={200}
            />
          </Field>
          <datalist id="building-kinds">
            {BUILDING_KINDS.map((k) => (
              <option key={k} value={k} />
            ))}
          </datalist>
          <Field label="Adres">
            <Textarea
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="ulica i numer, kod pocztowy, miejscowość"
              required
              maxLength={500}
              rows={2}
            />
          </Field>
          <div className="grid gap-2">
            <span className="text-sm font-medium">Zdjęcie główne</span>
            {photo ? (
              <div className="relative">
                <img src={photo.data} alt="Zdjęcie budynku" className="max-h-56 w-full rounded-md border object-cover" />
                <Button
                  type="button"
                  size="icon"
                  variant="destructive"
                  className="absolute top-2 right-2"
                  aria-label="Usuń zdjęcie"
                  onClick={() => setPhoto(null)}
                >
                  <Trash2 />
                </Button>
              </div>
            ) : null}
            <PhotoInput label="Zdjęcie główne budynku" onFiles={addPhoto} busy={busy} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Anuluj
            </Button>
            <Button type="submit" disabled={save.isPending || busy}>
              Zapisz
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
