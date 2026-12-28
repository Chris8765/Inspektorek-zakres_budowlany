import { describe, expect, it } from "vitest";
import {
  formatNextDate,
  inheritedDefects,
  nextInspectionDate,
  nextProtocolNumber,
} from "@/lib/protocol/rules";

describe("numer protokołu", () => {
  it("pierwszy protokół w grudniu 2026 to 1/12/2026", () => {
    expect(nextProtocolNumber([], "2026-12-15")).toBe("1/12/2026");
  });
  it("kolejny w tym samym miesiącu rośnie, a w nowym miesiącu zaczyna od 1", () => {
    const existing = ["1/12/2026", "2/12/2026"];
    expect(nextProtocolNumber(existing, "2026-12-20")).toBe("3/12/2026");
    expect(nextProtocolNumber(existing, "2027-01-04")).toBe("1/01/2027");
  });
});

describe("data następnej kontroli", () => {
  it("roczny: kontrola 15.12.2026 → 12.2027", () => {
    const next = nextInspectionDate("2026-12-15", "roczny");
    expect(formatNextDate(next, "roczny")).toBe("12.2027");
  });
  it("pięcioletni: kontrola 15.12.2026 → 12.2031", () => {
    const next = nextInspectionDate("2026-12-15", "pięcioletni");
    expect(formatNextDate(next, "pięcioletni")).toBe("12.2031");
  });
  it("półroczny: pierwsza połowa roku → listopad tego samego roku", () => {
    for (const date of ["2026-01-01", "2026-04-15", "2026-06-30"]) {
      const next = nextInspectionDate(date, "półroczny");
      expect(next).toBe("2026-11-30");
      expect(formatNextDate(next, "półroczny")).toBe("11.2026");
    }
  });
  it("półroczny: druga połowa roku → kwiecień następnego roku", () => {
    for (const date of ["2026-07-01", "2026-10-15", "2026-12-31"]) {
      const next = nextInspectionDate(date, "półroczny");
      expect(next).toBe("2027-04-30");
      expect(formatNextDate(next, "półroczny")).toBe("04.2027");
    }
  });
});

describe("dziedziczenie usterek", () => {
  it("przenosi usterki elementów i wnioski z poprzedniego protokołu", () => {
    const text = inheritedDefects({
      recommendations: "Naprawić rynny.",
      conclusions: "Obiekt nadaje się do użytkowania.",
      items: [
        { element: "Fundamenty", remarks: "" },
        { element: "Elewacja", remarks: "Ubytki tynku." },
      ],
    });
    expect(text).toContain("- Elewacja: Ubytki tynku.");
    expect(text).not.toContain("Fundamenty");
    expect(text).toContain("Naprawić rynny.");
    expect(text).toContain("Obiekt nadaje się do użytkowania.");
  });
});
