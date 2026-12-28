import { describe, expect, it } from "vitest";
import { buildBlocks, protocolFileName } from "@/lib/protocol/blocks";
import { DEFAULT_CONCLUSIONS, ELEMENT_GROUPS, ENVIRONMENT_GROUP_TITLE, SCOPE_TITLE } from "@/lib/protocol/constants";
import { canHideTech, conclusionPoints, groupItems, technicalRows, nextInspectionText } from "@/lib/protocol/rules";
import { EMPTY_INSPECTOR, EMPTY_TECH, KIND_LABELS, type ProtocolData } from "@/lib/protocol/types";

const protocol = (): ProtocolData => ({
  building: { id: "b", kind: "Budynek", address: "Adres", photo: null },
  inspection: {
    id: "i", building_id: "b", number: "1/12/2026", kind: "roczny", inspection_date: "2026-12-15",
    next_inspection_date: "2027-12-31", inspector: EMPTY_INSPECTOR, owner_name: "", owner_address: "", owner_phone: "",
    previous_inspection_date: null, previous_defects: "", repairs_done: "", reported_defects: "", unresolved: "",
    recommendations_html: "", tech: EMPTY_TECH, conclusions: DEFAULT_CONCLUSIONS, signature: null, attachments: [],
    hidden_tech: [], construction_types: [], aesthetics: [{ id: "a", element: "Tynki i okładziny", condition: "dobry", remarks: "" }],
  },
  items: [{ id: "e", position: 0, element: "Fundamenty", condition: "dobry", remarks: "", photos: [] }],
});

describe("zmiany protokołu z listy użytkownika", () => {
  it("estetyka występuje tylko w rocznej i pięcioletniej, pomiędzy oceną a kryteriami", () => {
    for (const kind of ["roczny", "półroczny", "pięcioletni"] as const) {
      const data = protocol();
      data.inspection.kind = kind;
      const blocks = buildBlocks(data);
      const aesthetic = blocks.findIndex((b) => b.t === "h" && b.text === "Estetyka budynku");
      if (kind !== "pięcioletni") expect(aesthetic).toBe(-1);
      else {
        expect(aesthetic).toBeGreaterThan(blocks.findIndex((b) => b.t === "h" && b.text === "Ocena stanu technicznego elementów budynku"));
        expect(aesthetic).toBeLessThan(blocks.findIndex((b) => b.t === "h" && b.text.startsWith("Kryteria ogólne")));
        expect(JSON.stringify(blocks[aesthetic + 1])).toContain("Tynki i okładziny");
      }
    }
  });
  it("usuwa wyłącznie ręcznie wybrane puste dane techniczne, zachowuje wypełnione", () => {
    const tech = { ...EMPTY_TECH, height: "12" };
    expect(canHideTech(tech, "built_area")).toBe(true);
    expect(canHideTech(tech, "height")).toBe(false);
    const rows = technicalRows(tech, ["built_area", "height"]);
    expect(rows.some(([label]) => label === "Powierzchnia zabudowy [m2]")).toBe(false);
    expect(rows).toContainEqual(["Wysokość [m]", "12"]);
    expect(rows).toContainEqual(["Kondygnacje podziemne", "—"]);
  });
  it("wnioski mają pięć edytowalnych punktów i potwierdzony rok 1994", () => {
    const points = conclusionPoints(DEFAULT_CONCLUSIONS);
    expect(points).toHaveLength(5);
    expect(points[4]).toContain("7 lipca 1994");
    expect(conclusionPoints("• Pierwszy\n\n* Zmieniony")).toEqual(["Pierwszy", "Zmieniony"]);
    expect(buildBlocks(protocol())).toContainEqual({ t: "box", title: expect.stringContaining("WNIOSKI KOŃCOWE"), runs: [], items: points });
  });
  it("konstrukcja pozwala wskazać wiele rodzajów i trafia do protokołu", () => {
    const data = protocol();
    data.inspection.construction_types = ["żelbetowa", "murowana"];
    expect(JSON.stringify(buildBlocks(data))).toContain("żelbetowa, murowana");
  });
  it("elementy zachowują grupy i wszystkie nowe pozycje domyślne", () => {
    expect(ELEMENT_GROUPS.map((g) => g.elements.length)).toEqual([23, 6, 5, 8]);
    expect(ELEMENT_GROUPS[0]?.elements).toContain("Warstwa fakturowa");
    const data = protocol();
    data.items[0]!.category = "Pokrycie dachowe i elementy odwodnienia";
    const grouped = groupItems(data.items, data.inspection.kind);
    expect(grouped.find((g) => g.title === "Elementy budynku")?.items).toHaveLength(0);
    expect(grouped.find((g) => g.title === "Pokrycie dachowe i elementy odwodnienia")?.items).toHaveLength(1);
  });
  it("zakres kontroli jest listą numerowaną z właściwą liczbą punktów", () => {
    for (const kind of ["roczny", "półroczny", "pięcioletni"] as const) {
      const data = protocol();
      data.inspection.kind = kind;
      const scope = buildBlocks(data).find((b) => b.t === "box" && b.title === SCOPE_TITLE);
      expect(scope).toMatchObject({ t: "box", numbered: true });
      if (!scope || scope.t !== "box") throw new Error("Brak ramki zakresu");
      expect(scope.items).toHaveLength(kind === "pięcioletni" ? 3 : 2);
    }
  });
  it("sekcja otoczenia występuje wyłącznie w kontroli rocznej i pięcioletniej", () => {
    const data = protocol();
    data.items.push({ id: "o", position: 1, element: "Ogrodzenie", condition: "dobry", remarks: "", photos: [], category: ENVIRONMENT_GROUP_TITLE });
    for (const kind of ["roczny", "półroczny", "pięcioletni"] as const) {
      data.inspection.kind = kind;
      expect(groupItems(data.items, kind).some((g) => g.title === ENVIRONMENT_GROUP_TITLE)).toBe(kind === "pięcioletni");
      expect(JSON.stringify(buildBlocks(data)).includes("Ogrodzenie")).toBe(kind === "pięcioletni");
    }
  });
  it("wszystkie widoczne nazwy kontroli są zgodne z nową listą", () => {
    expect(KIND_LABELS).toEqual({ roczny: "roczna", półroczny: "półroczna", pięcioletni: "roczna i pięcioletnia" });
  });
});

describe("nowe wymagania dokumentów", () => {
  it("dwa terminy tylko dla kontroli rocznej i pięcioletniej, od daty kontroli", () => {
    expect(nextInspectionText("2026-12-15", "2035-01-31", "pięcioletni")).toBe("roczna: 12 2027\npięcioletnia: 12 2031");
    expect(nextInspectionText("2026-12-15", "2027-12-31", "roczny")).toBe("12.2027");
    expect(nextInspectionText("2026-12-15", "2027-04-30", "półroczny")).toBe("04.2027");
    const data = protocol(); data.inspection.kind = "pięcioletni";
    expect(JSON.stringify(buildBlocks(data))).toContain("roczna: 12 2027\\npięcioletnia: 12 2031");
  });
  it("nazwa eksportu ma numer i adres oraz bezpieczne znaki", () => {
    const data = protocol(); data.inspection.number = "2/12/2026"; data.building.address = "ul. Łąkowa 12/3, Kraków";
    expect(protocolFileName(data, "pdf")).toBe("2-12-2026_ul. Łąkowa 12-3, Kraków.pdf");
    expect(protocolFileName(data, "docx")).toBe("2-12-2026_ul. Łąkowa 12-3, Kraków.docx");
  });
});


describe("podpisy dokumentacji fotograficznej", () => {
  it("nie wiąże podpisów z numerem pozycji, zachowuje numer zdjęcia elementu", () => {
    const data = protocol();
    data.items.push({ id: "f", position: 7, element: "Ogrodzenie", condition: "dobry", remarks: "", photos: [
      { id: "p1", data: "data:image/jpeg;base64,YWJj", w: 1, h: 1 },
      { id: "p2", data: "data:image/jpeg;base64,YWJj", w: 1, h: 1 },
    ] });
    const captions = () => buildBlocks(data).flatMap((b) => b.t === "images" ? b.images.map((img) => img.caption) : []);
    expect(captions()).toEqual(["Ogrodzenie – zdjęcie 1", "Ogrodzenie – zdjęcie 2"]);
    data.items.reverse();
    expect(captions()).toEqual(["Ogrodzenie – zdjęcie 1", "Ogrodzenie – zdjęcie 2"]);
  });
});
