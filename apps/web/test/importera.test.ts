import { describe, expect, it } from "vitest";
import { MAX_IMPORTRADER, tolkaBelopp, tolkaDatum, tolkaImport } from "../lib/importera";

describe("tolkaDatum", () => {
  it("reads ISO and Swedish day-first dates", () => {
    expect(tolkaDatum("2027-03-31")).toBe("2027-03-31");
    expect(tolkaDatum("31.3.2027")).toBe("2027-03-31");
    expect(tolkaDatum("1/12/2026")).toBe("2026-12-01");
  });
  it("refuses a date that does not exist", () => {
    expect(tolkaDatum("2027-02-30")).toBeNull();
    expect(tolkaDatum("mars")).toBeNull();
  });
});

describe("tolkaBelopp", () => {
  it("reads Swedish amounts", () => {
    expect(tolkaBelopp("1 234 567,50 kr")).toBe(1234568);
    expect(tolkaBelopp("900000")).toBe(900000);
    expect(tolkaBelopp("1 000")).toBe(1000);
  });
  it("refuses a negative amount and text", () => {
    expect(tolkaBelopp("-5")).toBeNull();
    expect(tolkaBelopp("abc")).toBeNull();
    expect(tolkaBelopp("")).toBeNull();
  });
});

describe("tolkaImport", () => {
  it("reads rows in the standard column order, tab separated, sorted by date", () => {
    const r = tolkaImport("2027-06-30\t950 000\t\t120 000\t27 000\n2027-03-31\t900 000");
    expect(r.fel).toEqual([]);
    expect(r.rader).toEqual([
      {
        datum: "2027-03-31",
        isk: 900000,
        kf: 0,
        af: 0,
        ovrigt: 0,
        insatt: null,
        anteckning: null,
        prognos_ar: null,
        prognos_regelar: null,
      },
      {
        datum: "2027-06-30",
        isk: 950000,
        kf: 0,
        af: 120000,
        ovrigt: 0,
        insatt: 27000,
        anteckning: null,
        prognos_ar: null,
        prognos_regelar: null,
      },
    ]);
  });

  it("follows a header row, whatever the column order", () => {
    const r = tolkaImport("Insatt;Datum;Kapitalförsäkring;ISK\n9000;31.3.2027;50000,40;900000");
    expect(r.fel).toEqual([]);
    expect(r.rader[0]).toMatchObject({
      datum: "2027-03-31",
      isk: 900000,
      kf: 50000,
      insatt: 9000,
    });
  });

  it("reports the line of each row it cannot read and keeps the rest", () => {
    const r = tolkaImport(
      "datum,isk\n2027-03-31,900000\nigår,5\n2027-03-31,1\n2027-06-30,x\n2027-09-30,",
    );
    expect(r.rader.map((x) => x.datum)).toEqual(["2027-03-31"]);
    expect(r.fel.map((f) => f.rad)).toEqual([3, 4, 5, 6]);
  });

  it("stops at the largest number of rows", () => {
    const rows = Array.from({ length: MAX_IMPORTRADER + 5 }, (_, i) => {
      const d = new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10);
      return `${d};1000`;
    });
    const r = tolkaImport(rows.join("\n"));
    expect(r.rader).toHaveLength(MAX_IMPORTRADER);
    expect(r.fel).toHaveLength(1);
  });
});
