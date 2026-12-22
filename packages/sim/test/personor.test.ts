// Thirty invented households, from 25-year-olds to pensioners and couples, run through the
// projection. Nothing here checks a figure against a source (the rules engine's own tests do
// that); these are the things that must hold for any household if the projection is sound.
import { addOre, inkomstskatt, ore, sumOre } from "@frihetsplan/rules";
import { describe, expect, it } from "vitest";
import { projiceraHushall, tidigasteSlutaJobbaAr, type Hushall } from "../src/hushall";
import { bygg, HUSHALL } from "./fixtures/personor";

const AR = 2027;
const RETURNS = ["1.5", "3.5", "5.5"];
const failYear = (h: Hushall) => projiceraHushall(h).result.forstaUnderskottAr ?? Infinity;

describe.each(HUSHALL.map((h) => [h.namn, h] as const))("%s", (_namn, test) => {
  const mellan = bygg(test, AR, "3.5");
  const { result } = projiceraHushall(mellan);

  it("income after tax is positive and below the income before tax, every year", () => {
    for (const year of result.ar) {
      for (const p of year.personer) {
        const fore = addOre(p.lon, p.pension);
        expect(p.inkomstEfterSkatt).toBeLessThanOrEqual(fore);
        if (fore > 0) expect(p.inkomstEfterSkatt).toBeGreaterThan(fore * 0.35);
        expect(p.skatt).toBe(fore - p.inkomstEfterSkatt);
      }
    }
  });

  it("no account is ever negative, and a year with a shortfall leaves nothing in the accounts", () => {
    for (const year of result.ar) {
      for (const p of year.personer) {
        expect(
          Math.min(p.iskVidAretsSlut, p.kfVidAretsSlut, p.afVidAretsSlut),
        ).toBeGreaterThanOrEqual(0);
      }
      if (year.underskott > 0) {
        // What is left is at most the year's own deposits (a skattereduktion paid in afterwards).
        const insatt = sumOre(year.personer.map((p) => p.insattning));
        expect(year.tillgangarVidAretsSlut).toBeLessThanOrEqual(insatt + 100);
      }
    }
  });

  it("what is taken out covers the missing spending and the tax on the savings, no more", () => {
    for (const year of result.ar) {
      if (year.underskott > 0) continue;
      const uttag = sumOre(year.personer.map((p) => p.uttag));
      const skatt = sumOre(year.personer.map((p) => p.kapitalskatt));
      expect(uttag).toBeGreaterThanOrEqual(year.saknasForUtgifter);
      expect(uttag).toBeLessThanOrEqual(year.saknasForUtgifter + skatt + 100);
    }
  });

  it("a year's tax matches the rules engine asked directly", () => {
    const year = result.ar[0];
    const person = mellan.personer[0];
    const row = year?.personer[0];
    if (!year || !person || !row) throw new Error("no first year");
    const direkt = inkomstskatt(AR, {
      fodelsear: person.fodelsear,
      arbetsinkomst: row.lon,
      pensionsinkomst: row.pension,
      kommunalSkattesats: mellan.kommunalSkattesats,
      begravningsavgiftssats: mellan.begravningsavgiftssats,
    }).result;
    expect(row.skatt).toBe(direkt.skatt);
  });

  it("a better return never makes the money run out earlier", () => {
    const years = RETURNS.map((r) => failYear(bygg(test, AR, r)));
    expect(years[1]).toBeGreaterThanOrEqual(years[0] ?? 0);
    expect(years[2]).toBeGreaterThanOrEqual(years[1] ?? 0);
  });

  it("more savings at the start never makes the money run out earlier", () => {
    const mer: Hushall = {
      ...mellan,
      personer: mellan.personer.map((p, i) =>
        i === 0 ? { ...p, isk: addOre(p.isk, ore(50_000_000)) } : p,
      ),
    };
    expect(failYear(mer)).toBeGreaterThanOrEqual(failYear(mellan));
  });

  it("spending more never makes the money last longer, and spending less never shorter", () => {
    const mer = { ...mellan, utgifterPerAr: addOre(mellan.utgifterPerAr, ore(6_000_000)) };
    const mindre = { ...mellan, utgifterPerAr: ore(Math.max(0, mellan.utgifterPerAr - 6_000_000)) };
    expect(failYear(mer)).toBeLessThanOrEqual(failYear(mellan));
    expect(failYear(mindre)).toBeGreaterThanOrEqual(failYear(mellan));
  });

  it("the earliest year to stop holds, and the year before it does not", () => {
    const senast = Math.min(
      mellan.tillAr,
      Math.max(...mellan.personer.map((p) => p.fodelsear + 75)),
    );
    if (senast < AR) return;
    const ar = tidigasteSlutaJobbaAr(mellan, AR, senast);
    if (ar === null) return;
    const stoppa = (y: number): Hushall => ({
      ...mellan,
      personer: mellan.personer.map((p) => ({ ...p, slutaJobbaAlder: y - p.fodelsear })),
    });
    expect(projiceraHushall(stoppa(ar)).result.haller).toBe(true);
    if (ar > AR) expect(projiceraHushall(stoppa(ar - 1)).result.haller).toBe(false);
  });
});
