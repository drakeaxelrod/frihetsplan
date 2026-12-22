// The annuity arithmetic is checked by hand and by its defining property: paying the amount
// each year, with the rest growing, empties the capital.
import {
  begravningsavgiftssats,
  ore,
  oreFromSek,
  rateFromDecimal,
  rateFromPercent,
} from "@frihetsplan/rules";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Plan } from "../src/projektion";
import { annuitetPerAr, jamforUttagstider } from "../src/uttagstid";

const kr = (s: string) => oreFromSek(s);

describe("annuitetPerAr", () => {
  it("no return: the capital split evenly", () => {
    expect(annuitetPerAr(kr("1000000"), 10, rateFromDecimal("0"))).toBe(kr("100000"));
  });

  it("by hand: 100 000 over 2 years at 10 % is 52 380,95 a year", () => {
    // P + (100 000 - P) x 1,1 pays the second P: P = 110 000 / 2,1 = 52 380,952...
    expect(annuitetPerAr(kr("100000"), 2, rateFromDecimal("0.1"))).toBe(kr("52380.95"));
  });

  it("one year pays out everything", () => {
    expect(annuitetPerAr(kr("123456"), 1, rateFromDecimal("0.05"))).toBe(kr("123456"));
  });

  it("a negative return gives less than an even split", () => {
    expect(annuitetPerAr(kr("1000000"), 10, rateFromPercent("-2"))).toBeLessThan(kr("100000"));
  });

  it("paying the amount every year empties the capital, to within rounding", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 50_000_000 }),
        fc.integer({ min: 1, max: 40 }),
        fc.integer({ min: -300, max: 800 }),
        (kronor, years, basisPoints) => {
          const rate = rateFromPercent(String(basisPoints / 100));
          const kapital = ore(kronor * 100);
          const payment = annuitetPerAr(kapital, years, rate);
          // Replay in floating point; the check is loose enough for float error.
          let left = Number(kapital);
          for (let i = 0; i < years; i += 1) left = (left - payment) * (1 + basisPoints / 10_000);
          const tolerance = Math.max(100 * years * 2, Number(kapital) * 1e-9);
          return (
            left >= -tolerance &&
            left <= tolerance * (1 + Math.abs(basisPoints) / 100) + years * 200
          );
        },
      ),
      { numRuns: 200 },
    );
  });

  it("rejects impossible input", () => {
    expect(() => annuitetPerAr(kr("1"), 0, rateFromDecimal("0"))).toThrow();
    expect(() => annuitetPerAr(ore(-1), 5, rateFromDecimal("0"))).toThrow();
    expect(() => annuitetPerAr(kr("1"), 5, rateFromDecimal("-1"))).toThrow();
  });
});

describe("jamforUttagstider", () => {
  const plan: Plan = {
    startAr: 2027,
    regelAr: 2027,
    fodelsear: 1965,
    slutaJobbaAlder: 62,
    tillAlder: 90,
    lonPerAr: ore(0),
    sparandePerAr: ore(0),
    utgifterPerAr: kr("280000"),
    isk: kr("2500000"),
    pensioner: [{ namn: "allman", franAlder: 67, beloppPerAr: kr("216000") }],
    realAvkastning: rateFromDecimal("0.02"),
    kommunalSkattesats: rateFromPercent("32"),
    begravningsavgiftssats: begravningsavgiftssats(2027),
  };
  const jamfor = (perioder: number[]) =>
    jamforUttagstider(plan, {
      namn: "tjanstepension",
      kapital: kr("1500000"),
      franAlder: 62,
      avkastning: rateFromDecimal("0.02"),
      perioder,
    });

  it("gives one row per period, with the amount from the annuity", () => {
    const { result } = jamfor([5, 10, 20]);
    expect(result.map((r) => r.ar)).toEqual([5, 10, 20]);
    expect(result[0]?.beloppPerAr).toBe(annuitetPerAr(kr("1500000"), 5, rateFromDecimal("0.02")));
    expect(result[0]?.summaUtbetalt).toBe(ore((result[0]?.beloppPerAr ?? 0) * 5));
  });

  it("a shorter period pays more per year and, here, more tax in total", () => {
    const [fem, tio, tjugo] = jamfor([5, 10, 20]).result;
    if (fem === undefined || tio === undefined || tjugo === undefined)
      throw new Error("unreachable");
    expect(fem.beloppPerAr).toBeGreaterThan(tio.beloppPerAr);
    expect(tio.beloppPerAr).toBeGreaterThan(tjugo.beloppPerAr);
    // 1 500 000 over five years is about 312 000 a year on top of nothing else: higher marginal
    // tax than the same capital spread thinly.
    expect(fem.summaSkatt).toBeGreaterThan(tjugo.summaSkatt);
  });

  it("refuses a period whose payments would fall outside the plan", () => {
    // From 62 for 30 years ends at 91; the plan ends at 90.
    expect(() => jamfor([30])).toThrow(/does not fit/);
    expect(() =>
      jamforUttagstider(plan, {
        namn: "tjanstepension",
        kapital: kr("1000000"),
        franAlder: 60,
        avkastning: rateFromDecimal("0.02"),
        perioder: [10],
      }),
    ).toThrow(/does not fit/);
  });

  it("does not change the plan it was given, and traces every row as a simplified model", () => {
    const before = plan.pensioner.length;
    const { trace } = jamfor([5, 10]);
    expect(plan.pensioner).toHaveLength(before);
    expect(trace).toHaveLength(2);
    expect(trace[0]?.inputs["modell"]).toMatch(/simplified/);
  });
});
