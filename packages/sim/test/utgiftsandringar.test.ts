/**
 * Lasting changes in spending from a given year (`utgiftsandringar`). Invented figures.
 */
import { ore, rateFromDecimal } from "@frihetsplan/rules";
import { describe, expect, it } from "vitest";
import { historiskaForlopp } from "../src/historik";
import { projiceraHushall, type Hushall, type Utgiftsandring } from "../src/hushall";

const AR = 2027;
const KR = (kronor: number) => ore(kronor * 100);

/** One person, 66, with no income and no return: each year's spending comes off the ISK. */
const PENSIONAR: Hushall = {
  startAr: AR,
  regelAr: AR,
  tillAr: AR + 5,
  personer: [
    {
      fodelsear: AR - 66,
      slutaJobbaAlder: 60,
      lonPerAr: ore(0),
      sparandePerAr: ore(0),
      isk: KR(3_000_000),
      pensioner: [],
    },
  ],
  utgifterPerAr: KR(300_000),
  realAvkastning: rateFromDecimal("0"),
  kommunalSkattesats: rateFromDecimal("0.32"),
  begravningsavgiftssats: rateFromDecimal("0.003"),
};
const med = (...utgiftsandringar: Utgiftsandring[]): Hushall => ({
  ...PENSIONAR,
  utgiftsandringar,
});
const utgifter = (h: Hushall) => projiceraHushall(h).result.ar.map((y) => y.utgifter);
const saknas = (h: Hushall) => projiceraHushall(h).result.ar.map((y) => y.saknasForUtgifter);

describe("a lasting change in spending", () => {
  it("applies from its year and every year after", () => {
    const h = med({ franAr: AR + 2, typ: "mindre", beloppPerAr: KR(72_000) });
    expect(utgifter(h)).toEqual([300, 300, 228, 228, 228, 228].map((t) => KR(t * 1000)));
    // With no income, what is missing each year is the whole of that year's spending.
    expect(saknas(h)).toEqual(utgifter(h));
  });
  it("changes add up, in either direction", () => {
    const h = med(
      { franAr: AR + 1, typ: "mindre", beloppPerAr: KR(60_000) },
      { franAr: AR + 3, typ: "mer", beloppPerAr: KR(100_000) },
    );
    expect(utgifter(h)).toEqual([300, 240, 240, 340, 340, 340].map((t) => KR(t * 1000)));
  });
  it("a decrease stops at zero, and a later increase is added to zero", () => {
    // The plan form refuses such a decrease; the engine has to take it, because the searches
    // try the same changes against lower levels of spending.
    expect(utgifter(med({ franAr: AR + 1, typ: "mindre", beloppPerAr: KR(500_000) }))).toEqual([
      KR(300_000),
      0,
      0,
      0,
      0,
      0,
    ]);
    const h = med(
      { franAr: AR + 1, typ: "mindre", beloppPerAr: KR(480_000) },
      { franAr: AR + 3, typ: "mer", beloppPerAr: KR(120_000) },
    );
    expect(utgifter(h)).toEqual([300, 0, 0, 120, 120, 120].map((t) => KR(t * 1000)));
    // In year order whatever order they are given in.
    const omvant = med(
      { franAr: AR + 3, typ: "mer", beloppPerAr: KR(120_000) },
      { franAr: AR + 1, typ: "mindre", beloppPerAr: KR(480_000) },
    );
    expect(utgifter(omvant)).toEqual(utgifter(h));
  });
  it("changes from the same year count together, whatever order they are given in", () => {
    // A move: the old rent goes and a new one comes, the same year.
    const a = med(
      { franAr: AR + 2, typ: "mindre", beloppPerAr: KR(400_000) },
      { franAr: AR + 2, typ: "mer", beloppPerAr: KR(200_000) },
    );
    const b = med(
      { franAr: AR + 2, typ: "mer", beloppPerAr: KR(200_000) },
      { franAr: AR + 2, typ: "mindre", beloppPerAr: KR(400_000) },
    );
    expect(utgifter(a)).toEqual([300, 300, 100, 100, 100, 100].map((t) => KR(t * 1000)));
    expect(utgifter(b)).toEqual(utgifter(a));
  });
  it("says in the working what the plan's spending was and what has changed", () => {
    const h = med({ franAr: AR + 2, typ: "mindre", beloppPerAr: KR(72_000) });
    const steg = projiceraHushall(h).trace.map((s) => [
      s.inputs["utgifter"],
      s.inputs["utgifter_i_planen"],
      s.inputs["andring_av_utgifterna_hittills"],
    ]);
    expect(steg[0]).toEqual([KR(300_000), undefined, undefined]);
    expect(steg[2]).toEqual([KR(228_000), KR(300_000), KR(-72_000)]);
  });
  it("leaves more on the accounts by exactly what is not spent", () => {
    const utan = projiceraHushall(PENSIONAR).result.ar.at(-1)?.tillgangarVidAretsSlut ?? 0;
    const medAndring =
      projiceraHushall(
        med({ franAr: AR + 2, typ: "mindre", beloppPerAr: KR(72_000) }),
      ).result.ar.at(-1)?.tillgangarVidAretsSlut ?? 0;
    // Four years of 72 000 kr less, with no return. What stays on the account is taxed there,
    // so a little less than the whole of it is left.
    expect(medAndring - utan).toBeLessThanOrEqual(KR(4 * 72_000));
    expect(medAndring - utan).toBeGreaterThan(KR(4 * 72_000 - 10_000));
  });
  it("without changes the year's spending is the plan's", () => {
    expect(utgifter(PENSIONAR)).toEqual(Array.from({ length: 6 }, () => KR(300_000)));
    expect(utgifter(med())).toEqual(utgifter(PENSIONAR));
  });
  it("follows the plan through the historical runs", () => {
    const lang: Hushall = { ...PENSIONAR, tillAr: AR + 29, utgifterPerAr: KR(150_000) };
    const dyrare: Hushall = {
      ...lang,
      utgiftsandringar: [{ franAr: AR + 1, typ: "mer", beloppPerAr: KR(150_000) }],
    };
    const val = { aktieandel: rateFromDecimal("1"), ovrigRealAvkastning: rateFromDecimal("0") };
    const a = historiskaForlopp(lang, val).result;
    const b = historiskaForlopp(dyrare, val).result;
    expect(b.antalSomHaller).toBeLessThan(a.antalSomHaller);
  });
  it("refuses a year outside the plan, a negative amount and a kind that is neither", () => {
    expect(() => projiceraHushall(med({ franAr: AR - 1, typ: "mer", beloppPerAr: KR(1) }))).toThrow(
      RangeError,
    );
    expect(() => projiceraHushall(med({ franAr: AR + 9, typ: "mer", beloppPerAr: KR(1) }))).toThrow(
      RangeError,
    );
    expect(() =>
      projiceraHushall(med({ franAr: AR + 1, typ: "mer", beloppPerAr: ore(-1) })),
    ).toThrow(RangeError);
    expect(() =>
      projiceraHushall(med({ franAr: AR + 1, typ: "annat" as "mer", beloppPerAr: KR(1) })),
    ).toThrow(RangeError);
  });
});
