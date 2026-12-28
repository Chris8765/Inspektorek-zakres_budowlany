import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { applyOps, mergeOps, type Op } from "@/lib/offline/queue";
import { clearMemoryStore, setOfflineUser } from "@/lib/offline/store";
import { cachedRead, enqueue, getSyncState, pendingOps, runSync } from "@/lib/offline/sync";
import { legalBasis, scopeText } from "@/lib/protocol/constants";
import { buildBlocks } from "@/lib/protocol/blocks";
import { EMPTY_INSPECTOR, EMPTY_TECH, type InspectionKind, type ProtocolData } from "@/lib/protocol/types";

function protocol(kind: InspectionKind = "roczny"): ProtocolData {
  return {
    building: { id: "b1", kind: "Budynek biurowy", address: "ul. Testowa 1", photo: null },
    inspection: {
      id: "p1", building_id: "b1", number: "1/12/2026", kind, inspection_date: "2026-12-15",
      next_inspection_date: "2027-12-31", inspector: EMPTY_INSPECTOR, owner_name: "", owner_address: "",
      owner_phone: "", previous_inspection_date: null, previous_defects: "", repairs_done: "",
      reported_defects: "", unresolved: "", recommendations_html: "", tech: EMPTY_TECH, conclusions: "",
      signature: null, attachments: [], construction_types: [], hidden_tech: [], aesthetics: [],
    },
    items: [{ id: "i1", position: 0, element: "Fundamenty", condition: "dobry", remarks: "", photos: [] }],
  };
}

const online = (value: boolean) => vi.spyOn(navigator, "onLine", "get").mockReturnValue(value);

describe("podstawa prawna i zakres kontroli według rodzaju przeglądu", () => {
  const annual =
    "Art. 62 ust. 1 pkt 1a, pkt 1b i pkt 2 i art. 62a ust. 1 – 4 ustawy z dnia 7 lipca 1994 roku – Prawo budowlane (Dz. U. z 2020 poz. 1333 z p. zm.)";
  const short =
    "ZAKRES KONTROLI OBEJMUJE SPRAWDZENIE:\n1) wykonania zaleceń z poprzednich kontroli okresowych,\n2) elementów budynku narażone na szkodliwe wpływy atmosferyczne i niszczące działania czynników występujących podczas użytkowania obiektu,";

  it("roczny: pkt 1a, 1b i 2 oraz dwa punkty zakresu", () => {
    expect(legalBasis("roczny")).toBe(annual);
    expect(scopeText("roczny")).toBe(short);
  });
  it("roczny i pięcioletni: pkt 1a, 1b i 2, zakres z trzema punktami bez zmian", () => {
    expect(legalBasis("pięcioletni")).toBe(annual);
    expect(scopeText("pięcioletni")).toContain("3) stanu technicznego i przydatności do użytkowania");
  });
  it("półroczny: art. 62 ust. 1 pkt 3 oraz dwa punkty zakresu", () => {
    expect(legalBasis("półroczny")).toBe(
      "Art. 62 ust. 1 pkt 3 ustawy z dnia 7 lipca 1994 roku – Prawo budowlane (Dz. U. z 2020 poz. 1333 z p. zm.)",
    );
    expect(scopeText("półroczny")).toBe(short);
  });
  it("protokół drukuje tekst właściwy dla rodzaju kontroli", () => {
    const text = JSON.stringify(buildBlocks(protocol("półroczny")));
    expect(text).toContain("Art. 62 ust. 1 pkt 3 ustawy");
    expect(text).not.toContain("pkt 1a");
    expect(text).not.toContain("3) stanu technicznego");
  });
});

describe("zapis lokalny i wysyłka po odzyskaniu sieci", () => {
  beforeEach(() => {
    clearMemoryStore();
    setOfflineUser("user-1");
  });
  afterEach(() => vi.restoreAllMocks());

  it("bez internetu zmiany zostają na urządzeniu i są widoczne w protokole", async () => {
    online(false);
    const send = vi.fn(async () => {});
    await enqueue([{ t: "inspection", inspectionId: "p1", patch: { owner_name: "Jan" } }]);
    await enqueue([{ t: "inspection", inspectionId: "p1", patch: { owner_phone: "123" } }]);
    expect(await runSync(send)).toBe(false);
    expect(send).not.toHaveBeenCalled();
    expect(getSyncState().status).toBe("local");
    const local = applyOps(protocol(), await pendingOps());
    expect(local.inspection.owner_name).toBe("Jan");
    expect(local.inspection.owner_phone).toBe("123");
  });

  it("po powrocie sieci wysyła zmiany jeden raz i oznacza je jako wysłane", async () => {
    online(false);
    await enqueue([
      { t: "inspection", inspectionId: "p1", patch: { owner_name: "Jan" } },
      { t: "item", inspectionId: "p1", itemId: "i1", patch: { remarks: "Pęknięcia" } },
    ]);
    online(true);
    const sent: Op[] = [];
    expect(await runSync(async (op) => void sent.push(op))).toBe(true);
    expect(sent).toHaveLength(2);
    expect(getSyncState().status).toBe("sent");
    expect(await pendingOps()).toHaveLength(0);
    expect(await runSync(async (op) => void sent.push(op))).toBe(true);
    expect(sent).toHaveLength(2);
  });

  it("nieudana wysyłka nie gubi zmian, także wpisanych w jej trakcie", async () => {
    online(true);
    await enqueue([{ t: "inspection", inspectionId: "p1", patch: { owner_name: "Jan", owner_phone: "1" } }]);
    const failing = async () => {
      await enqueue([{ t: "inspection", inspectionId: "p1", patch: { owner_phone: "2" } }]);
      throw new Error("Failed to fetch");
    };
    expect(await runSync(failing)).toBe(false);
    expect(getSyncState()).toEqual({ status: "local", error: null });
    const ops = await pendingOps();
    expect(ops).toEqual([{ t: "inspection", inspectionId: "p1", patch: { owner_name: "Jan", owner_phone: "2" } }]);
  });

  it("usunięcie elementu zastępuje jego niewysłane zmiany", () => {
    const edit: Op = { t: "item", inspectionId: "p1", itemId: "i1", patch: { remarks: "x" } };
    const del: Op = { t: "itemDelete", inspectionId: "p1", itemId: "i1" };
    expect(mergeOps(edit, del)).toEqual(del);
    expect(applyOps(protocol(), [edit, del]).items).toHaveLength(0);
  });

  it("dane pobrane wcześniej otwierają się bez internetu", async () => {
    online(true);
    expect(await cachedRead("buildings", async () => ["A"])).toEqual(["A"]);
    online(false);
    const fetcher = vi.fn(async () => ["B"]);
    expect(await cachedRead("buildings", fetcher)).toEqual(["A"]);
    expect(fetcher).not.toHaveBeenCalled();
    await expect(cachedRead("other", fetcher)).rejects.toThrow("Brak połączenia");
  });

  it("dane jednego użytkownika nie są widoczne dla drugiego na tym samym urządzeniu", async () => {
    online(true);
    await cachedRead("buildings", async () => ["A"]);
    setOfflineUser("user-2");
    online(false);
    await expect(cachedRead("buildings", async () => ["B"])).rejects.toThrow("Brak połączenia");
  });
});
