// Tax rates per kommun, imported from Skatteverket's open data "Skattesatser per kommun".
// The expected values below are rows read from the API on 2026-12-14:
// https://skatteverket.entryscape.net/rowstore/dataset/c67b320b-ffee-4876-b073-dd9236cd2a99
import { describe, expect, it } from "vitest";
import { begravningsavgiftssats } from "../src/inkomstskatt";
import { rateToString } from "../src/money";
import {
  forsamlingar,
  kommuner,
  kyrkoavgiftssats,
  skattesatserForKommun,
} from "../src/skattesatser";

describe("skattesatser per kommun", () => {
  it("has all 290 kommuner for both years", () => {
    expect(kommuner(2026)).toHaveLength(290);
    expect(kommuner(2027)).toHaveLength(290);
    expect(kommuner(2027).find((k) => k.kod === "0180")?.namn).toBe("STOCKHOLM");
  });

  it("Stockholm 2027: kommun 18,22, region 12,28, begravningsavgift 0,08", () => {
    const s = skattesatserForKommun(2027, "0180");
    expect(rateToString(s.kommunalskatt)).toBe("0.1822");
    expect(rateToString(s.regionskatt)).toBe("0.1228");
    expect(rateToString(s.kommunalSkattesats)).toBe("0.305");
    expect(rateToString(s.begravningsavgiftssats)).toBe("0.0008");
  });

  it("Stockholm 2026: region 12,33, begravningsavgift 0,07", () => {
    const s = skattesatserForKommun(2026, "0180");
    expect(rateToString(s.regionskatt)).toBe("0.1233");
    expect(rateToString(s.begravningsavgiftssats)).toBe("0.0007");
  });

  it("Lund 2027: kommun 21,24, region 11,18; Dalby församling kyrkoavgift 1,13", () => {
    const s = skattesatserForKommun(2027, "1281");
    expect(rateToString(s.kommunalSkattesats)).toBe("0.3242");
    expect(forsamlingar(2027, "1281")).toContain("DALBY FÖRSAMLING");
    expect(rateToString(kyrkoavgiftssats(2027, "1281", "DALBY FÖRSAMLING"))).toBe("0.0113");
  });

  it("Gotland has no region tax: 33,6 in total", () => {
    expect(rateToString(skattesatserForKommun(2027, "0980").kommunalSkattesats)).toBe("0.336");
  });

  it("agrees with the begravningsavgift figures from the other sources", () => {
    for (const year of [2026, 2027]) {
      const ovriga = rateToString(begravningsavgiftssats(year));
      for (const { kod } of kommuner(year)) {
        const expected =
          kod === "0180"
            ? rateToString(begravningsavgiftssats(year, "stockholm"))
            : kod === "0687"
              ? rateToString(begravningsavgiftssats(year, "tranas"))
              : ovriga;
        expect(rateToString(skattesatserForKommun(year, kod).begravningsavgiftssats), kod).toBe(
          expected,
        );
      }
    }
  });

  it("throws for an unknown kommun or församling", () => {
    expect(() => skattesatserForKommun(2027, "9999")).toThrow();
    expect(() => kyrkoavgiftssats(2027, "1281", "INGEN FÖRSAMLING")).toThrow();
    expect(() => kommuner(2020)).toThrow();
  });
});
