/**
 * Saving that stops before the wage does (`sparaTillAlder`). Invented figures.
 */
import { ore, rateFromDecimal } from "@frihetsplan/rules";
import { describe, expect, it } from "vitest";
import { projiceraHushall, type Hushall } from "../src/hushall";

const AR = 2027;
const KR = (kronor: number) => ore(kronor * 100);

/** One person, 40 years old, who works to 65, with an ISK and no return. */
const ENKEL: Hushall = {
  startAr: AR,
  regelAr: AR,
  tillAr: AR + 5,
  personer: [
    {
      fodelsear: AR - 40,
      slutaJobbaAlder: 65,
      lonPerAr: KR(600_000),
      sparandePerAr: KR(120_000),
      isk: KR(500_000),
      pensioner: [],
    },
  ],
  utgifterPerAr: KR(300_000),
  realAvkastning: rateFromDecimal("0"),
  kommunalSkattesats: rateFromDecimal("0.32"),
  begravningsavgiftssats: rateFromDecimal("0.003"),
};
const [EN] = ENKEL.personer;
if (!EN) throw new Error("one person");
const med = (sparaTillAlder: number): Hushall => ({
  ...ENKEL,
  personer: [{ ...EN, sparaTillAlder }],
});
const insatt = (h: Hushall, person = 0) =>
  projiceraHushall(h).result.ar.map((y) => y.personer[person]?.insattning ?? ore(0));

describe("saving that stops before the wage", () => {
  it("is paid in until the year before the age, and not from the year of the age", () => {
    // 40 in the first year: saves at 40 and 41 as without the age (the deposit is recorded
    // after the year's tax on the savings is taken from it), and nothing from 42.
    const utan = insatt(ENKEL);
    expect(utan[0]).toBeGreaterThan(KR(110_000));
    expect(insatt(med(42))).toEqual([utan[0], utan[1], 0, 0, 0, 0]);
  });
  it("leaves the wage and its tax as they were", () => {
    const utan = projiceraHushall(ENKEL).result.ar;
    const medStopp = projiceraHushall(med(42)).result.ar;
    expect(medStopp.map((y) => y.personer[0]?.inkomstEfterSkatt)).toEqual(
      utan.map((y) => y.personer[0]?.inkomstEfterSkatt),
    );
    expect(medStopp.every((y) => y.personer[0]?.arbetar)).toBe(true);
    expect(medStopp.every((y) => y.underskott === 0)).toBe(true);
  });
  it("an age already reached means nothing is saved, and one at the stop age changes nothing", () => {
    expect(insatt(med(40))).toEqual([0, 0, 0, 0, 0, 0]);
    expect(insatt(med(65))).toEqual(insatt(ENKEL));
  });
  it("still stops at the age when the age to stop working is moved later", () => {
    // The searches for another year to stop move `slutaJobbaAlder`; the saving must not follow.
    const flyttad: Hushall = {
      ...ENKEL,
      tillAr: AR + 8,
      personer: [{ ...EN, slutaJobbaAlder: 70, sparaTillAlder: 43 }],
    };
    const ar = insatt(flyttad);
    expect(ar.slice(0, 3).every((v) => v > 0)).toBe(true);
    expect(ar.slice(3)).toEqual([0, 0, 0, 0, 0, 0]);
  });
  it("with two people only the one with the age stops, while both work", () => {
    const tva = (sparaTillAlder?: number): Hushall => ({
      ...ENKEL,
      personer: [
        { ...EN, ...(sparaTillAlder === undefined ? {} : { sparaTillAlder }) },
        { ...EN, sparandePerAr: KR(60_000) },
      ],
    });
    const utan = insatt(tva());
    expect(insatt(tva(41))).toEqual([utan[0], 0, 0, 0, 0, 0]);
    expect(insatt(tva(41), 1).every((v) => v > KR(50_000))).toBe(true);
  });
  it("is not used in years when someone has stopped working: then what is over is saved", () => {
    // The second person stops in the third year. From then the household's income is set
    // against its spending, as for any household, whatever the saving in the plan says.
    const tva: Hushall = {
      ...ENKEL,
      personer: [
        { ...EN, sparaTillAlder: 41 },
        { ...EN, slutaJobbaAlder: 42, sparandePerAr: ore(0) },
      ],
    };
    const ar = insatt(tva);
    expect(ar[1]).toBe(0);
    expect(ar[2]).toBeGreaterThan(0);
  });
  it("says in the working that the saving has stopped", () => {
    const steg = projiceraHushall(med(42)).trace.filter((s) => "sparandet_har_upphort" in s.inputs);
    expect(steg.map((s) => s.inputs["sparandet_har_upphort"])).toEqual([
      false,
      false,
      true,
      true,
      true,
      true,
    ]);
    const utan = projiceraHushall(ENKEL).trace;
    expect(utan.some((s) => "sparandet_har_upphort" in s.inputs)).toBe(false);
  });
  it("refuses an age that is not a whole number", () => {
    expect(() => projiceraHushall(med(41.5))).toThrow(RangeError);
  });
});
