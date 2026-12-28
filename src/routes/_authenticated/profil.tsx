import { useAppSession } from "@/lib/offline/use-session";
import { ManageAccountButton } from "@lovable.dev/lovable-auth-js";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Field, Section } from "@/components/Field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { lovable } from "@/integrations/lovable-client";
import { getProfile, saveProfile } from "@/lib/protocol/data";
import { EMPTY_INSPECTOR, type Inspector } from "@/lib/protocol/types";

export const Route = createFileRoute("/_authenticated/profil")({
  head: () => ({
    meta: [
      { title: "Profil – Inspektorek + Zakres Budowlany" },
      { name: "description", content: "Dane kontrolującego wstawiane do nowych protokołów." },
      { property: "og:title", content: "Profil – Inspektorek + Zakres Budowlany" },
      { property: "og:description", content: "Dane kontrolującego wstawiane do nowych protokołów." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Profile,
});

function Profile() {
  const session = useAppSession();
  const qc = useQueryClient();
  const profile = useQuery({ queryKey: ["profile"], queryFn: getProfile, enabled: !!session });
  const [form, setForm] = useState<Inspector | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);

  useEffect(() => {
    if (form === null && profile.data !== undefined) {
      setForm(profile.data ?? { ...EMPTY_INSPECTOR, email: session?.user.email ?? "" });
    }
  }, [form, profile.data, session]);

  const save = useMutation({
    mutationFn: async () => {
      if (!session || !form) throw new Error("Brak sesji");
      await saveProfile(session.user.id, form);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Zapisano dane kontrolującego");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const set = (k: keyof Inspector) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => (f ? { ...f, [k]: e.target.value } : f));

  return (
    <div className="mx-auto grid max-w-2xl gap-5">
      <h1 className="text-2xl font-bold text-primary">Profil</h1>
      <Section title="Dane kontrolującego">
        {profile.isError ? (
          <p role="alert" className="text-sm text-destructive">
            Nie udało się wczytać profilu.
          </p>
        ) : form === null ? (
          <p className="text-sm text-muted-foreground">Wczytywanie…</p>
        ) : (
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <Field label="Imię i nazwisko" className="sm:col-span-2">
              <Input value={form.full_name} onChange={set("full_name")} maxLength={200} />
            </Field>
            <Field label="Nr uprawnień budowlanych">
              <Input value={form.license_no} onChange={set("license_no")} maxLength={100} />
            </Field>
            <Field label="Nr członkowski">
              <Input value={form.membership_no} onChange={set("membership_no")} maxLength={100} />
            </Field>
            <Field label="Telefon">
              <Input type="tel" value={form.phone} onChange={set("phone")} maxLength={50} />
            </Field>
            <Field label="E-mail">
              <Input type="email" value={form.email} onChange={set("email")} maxLength={200} />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={save.isPending}>
                Zapisz
              </Button>
            </div>
          </form>
        )}
      </Section>
      <Section title="Konto">
        <p className="text-sm">
          Zalogowano jako <strong>{session?.user.name ?? session?.user.email ?? "użytkownik"}</strong>
        </p>
        <div>
          <ManageAccountButton client={lovable.auth} locale="pl" onError={(e: Error) => setAccountError(e.message)}>
            <Button variant="outline">Zarządzaj kontem i hasłem</Button>
          </ManageAccountButton>
          {accountError ? (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {accountError}
            </p>
          ) : null}
        </div>
      </Section>
    </div>
  );
}
