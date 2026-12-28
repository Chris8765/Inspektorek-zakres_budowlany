import { describe, expect, it } from "vitest";
import { buildBlocks } from "@/lib/protocol/blocks";
import { LIMIT_BYTES } from "@/lib/protocol/constants";
import { dataUrlBytes } from "@/lib/protocol/images";
import { htmlToRuns } from "@/lib/protocol/richtext";
import { photosBytes } from "@/lib/protocol/size";
import { EMPTY_INSPECTOR, EMPTY_TECH, type ProtocolData } from "@/lib/protocol/types";

describe("wymagania eksportu", () => {
  it("limit 5 MB odnosi się do rzeczywistych bajtów zdjęć, a nie rozmiaru base64", () => {
    expect(LIMIT_BYTES).toBe(5 * 1024 * 1024);
    expect(dataUrlBytes("data:image/jpeg;base64,YWJj")).toBe(3);
    expect(photosBytes([{ id: "p", data: "data:image/jpeg;base64,YWJj", w: 1, h: 1 }])).toBe(3);
  });
  it("bloki czystego protokołu nie zawierają nazwy ani logo aplikacji", () => {
    const data: ProtocolData = {
      building: { id: "b", kind: "Budynek mieszkalny", address: "ul. Testowa 15", photo: null },
      inspection: {
        id: "i", building_id: "b", number: "1/12/2026", kind: "roczny",
        inspection_date: "2026-12-15", next_inspection_date: "2027-12-31",
        inspector: EMPTY_INSPECTOR, owner_name: "", owner_address: "", owner_phone: "",
        previous_inspection_date: null, previous_defects: "", repairs_done: "",
        reported_defects: "", unresolved: "", recommendations_html: "",
        tech: EMPTY_TECH, conclusions: "Obiekt nadaje się do użytkowania.",
        signature: null, attachments: [], construction_types: [], hidden_tech: [], aesthetics: [],
      },
      items: [],
    };
    const encoded = JSON.stringify(buildBlocks(data));
    expect(encoded).not.toContain("Inspektorek");
    expect(encoded).not.toContain("Zakres Budowlany");
    expect(encoded).not.toContain("logo_1");
    expect(encoded).toContain("12.2027");
  });
  it("mini-edytor zachowuje pogrubienie i podkreślenie, usuwa skrypty", () => {
    expect(htmlToRuns('<b><u>Pilna naprawa</u></b><script>alert(1)</script>')).toEqual([
      { text: "Pilna naprawa", bold: true, underline: true },
    ]);
  });
});
