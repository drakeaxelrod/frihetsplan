// One-off amounts (an inheritance, a sale, a large purchase) in the household projection.
// No figure here comes from a source: these are properties that must hold for any household,
// checked for the thirty invented households, plus worked cases small enough to follow by hand.
import { ore, rateFromDecimal, subOre, sumOre } from "@frihetsplan/rules";
import { describe, expect, it } from "vitest";
import { historiskaForlopp } from "../src/historik";
import { projiceraHushall, type Handelse, type Hushall } from "../src/hushall";
import { bygg, HUSHALL } from "./fixtures/personor";

const AR = 2027;
const KR = (kronor: number) => ore(kronor * 100);
const slut = (h: Hushall, ar: number) => {
  const row = projiceraHushall(h).result.ar.find((y) => y.ar === ar);
  if (!row) throw new Error(`no year ${String(ar)}`);
  return row;
};
const med = (h: Hushall, ...handelser: Handelse[]): Hushall => ({ ...h, handelser });

/** One person, 40 years old, who works and saves, with nothing but an ISK and no return. */
const ENKEL: Hushall = {
  startAr: AR,
  regelAr: AR,
  tillAr: AR + 4,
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

/** A retired person with no income: the year's spending comes out of the savings. */
const tom = {
  fodelsear: AR - 66,
  slutaJobbaAlder: 60,
  lonPerAr: ore(0),
  sparandePerAr: ore(0),
  isk: ore(0),
  pensioner: [],
};

describe("a one-off amount going out", () => {
  it("is taken from the year's saving first, and the part of the saving that was spent is not taxed as a deposit", () => {
    // 50 000 kr out in the first year, with 120 000 kr saved that year: 70 000 kr is paid in.
    const utan = slut(ENKEL, AR);
    const row = slut(med(ENKEL, { ar: AR, typ: "ut", belopp: KR(50_000) }), AR);
    const [p, q] = [row.personer[0], utan.personer[0]];
    if (!p || !q) throw new Error("no person");
    const mindreSkatt = subOre(q.kapitalskatt, p.kapitalskatt);
    expect(mindreSkatt).toBeGreaterThan(0);
    expect(subOre(utan.tillgangarVidAretsSlut, row.tillgangarVidAretsSlut)).toBe(
      subOre(KR(50_000), mindreSkatt),
    );
    expect(p.insattning).toBe(subOre(KR(70_000), p.kapitalskatt));
    expect(p.uttag).toBe(0);
    expect(row.engangsbeloppUt).toBe(KR(50_000));
    expect(row.underskott).toBe(0);
  });

  it("beyond the year's saving comes out of the accounts", () => {
    // 200 000 kr out: the whole saving of 120 000 kr, then 80 000 kr and the year's tax on
    // the savings from the ISK. Nothing is paid in.
    const row = slut(med(ENKEL, { ar: AR, typ: "ut", belopp: KR(200_000) }), AR);
    const p = row.personer[0];
    if (!p) throw new Error("no person");
    expect(p.insattning).toBe(0);
    expect(p.uttag).toBe(sumOre([KR(80_000), p.kapitalskatt]));
    expect(row.tillgangarVidAretsSlut).toBe(subOre(KR(500_000), p.uttag));
  });

  it("that savings cannot cover is paid out of the wage in a working year, and is no shortfall", () => {
    // 700 000 kr out in the first year, with 120 000 kr saved and 500 000 kr in the ISK: the
    // account is emptied and the rest, with the year's tax on the savings, comes out of the
    // wage. The wage after tax, less the saving, has room for it.
    const r = projiceraHushall(med(ENKEL, { ar: AR, typ: "ut", belopp: KR(700_000) })).result;
    const row = r.ar[0];
    const p = row?.personer[0];
    if (!row || !p) throw new Error("no first year");
    expect(r.haller).toBe(true);
    expect(row.tillgangarVidAretsSlut).toBe(0);
    expect(row.engangsbeloppUrLon).toBe(sumOre([KR(80_000), p.kapitalskatt]));
  });

  it("is a shortfall beyond what the year's wage after tax has room for", () => {
    // 5 mnkr out. The wage pays at most the income after tax less the 120 000 kr of saving.
    const r = projiceraHushall(med(ENKEL, { ar: AR, typ: "ut", belopp: KR(5_000_000) })).result;
    const row = r.ar[0];
    const p = row?.personer[0];
    if (!row || !p) throw new Error("no first year");
    expect(r.forstaUnderskottAr).toBe(AR);
    expect(row.engangsbeloppUrLon).toBe(subOre(p.inkomstEfterSkatt, KR(120_000)));
    expect(row.underskott).toBe(
      subOre(
        sumOre([KR(5_000_000), p.kapitalskatt]),
        sumOre([KR(620_000), row.engangsbeloppUrLon]),
      ),
    );
  });

  it("does not sink a plan for someone who works and has no savings", () => {
    const utanSparande: Hushall = {
      ...ENKEL,
      personer: ENKEL.personer.map((p) => ({ ...p, sparandePerAr: ore(0), isk: ore(0) })),
    };
    const r = projiceraHushall(med(utanSparande, { ar: AR, typ: "ut", belopp: KR(10_000) })).result;
    expect(r.haller).toBe(true);
    expect(r.ar[0]?.engangsbeloppUrLon).toBe(KR(10_000));
  });

  it("after work has stopped gives a shortfall if the accounts cannot cover it", () => {
    const pensionar: Hushall = { ...ENKEL, personer: [{ ...tom, isk: KR(900_000) }] };
    expect(projiceraHushall(pensionar).result.forstaUnderskottAr).toBe(AR + 2);
    const r = projiceraHushall(med(pensionar, { ar: AR, typ: "ut", belopp: KR(700_000) })).result;
    expect(r.forstaUnderskottAr).toBe(AR);
    expect(r.ar[0]?.engangsbeloppUrLon).toBe(0);
  });
});

describe("a one-off amount coming in", () => {
  it("is paid in at the end of the year, less only the tax a deposit adds", () => {
    const utan = slut(ENKEL, AR);
    const row = slut(med(ENKEL, { ar: AR, typ: "in", belopp: KR(400_000) }), AR);
    const skillnad = subOre(row.tillgangarVidAretsSlut, utan.tillgangarVidAretsSlut);
    const merSkatt = subOre(
      row.personer[0]?.kapitalskatt ?? ore(0),
      utan.personer[0]?.kapitalskatt ?? ore(0),
    );
    expect(merSkatt).toBeGreaterThan(0);
    expect(skillnad).toBe(subOre(KR(400_000), merSkatt));
    expect(row.engangsbeloppIn).toBe(KR(400_000));
  });

  it("and going out the same year cancel: nothing is sold and nothing more is taxed", () => {
    const utan = slut(ENKEL, AR);
    const row = slut(
      med(
        ENKEL,
        { ar: AR, typ: "in", belopp: KR(3_000_000) },
        { ar: AR, typ: "ut", belopp: KR(3_000_000) },
      ),
      AR,
    );
    expect(row.tillgangarVidAretsSlut).toBe(utan.tillgangarVidAretsSlut);
    expect(row.personer[0]?.kapitalskatt).toBe(utan.personer[0]?.kapitalskatt);
  });

  it("to either person covers the household's need before anyone sells funds", () => {
    // A retired couple with no income and 300 000 kr of spending. The first has an ordinary
    // account with a large untaxed gain, the second has nothing. 1 mnkr comes in: whoever
    // receives it, the year's spending is paid from it and no funds are sold.
    const par: Hushall = {
      ...ENKEL,
      tillAr: AR,
      personer: [{ ...tom, af: { varde: KR(2_000_000), omkostnadsbelopp: KR(500_000) } }, tom],
    };
    const utan = slut(par, AR);
    expect(utan.personer[0]?.uttag).toBeGreaterThan(KR(300_000));
    const till = [0, 1].map((person) =>
      slut(med(par, { ar: AR, typ: "in", belopp: KR(1_000_000), person }), AR),
    );
    for (const row of till) {
      expect(row.underskott).toBe(0);
      // Only the yearly tax on the funds' schablonintäkt comes out of the account.
      expect(row.personer[0]?.uttag).toBeLessThan(KR(5_000));
      expect(row.personer[0]?.afVidAretsSlut).toBeGreaterThan(KR(1_995_000));
    }
    const [a, b] = till.map((row) => row.tillgangarVidAretsSlut);
    expect(Math.abs((a ?? 0) - (b ?? 0))).toBeLessThan(KR(5_000));
  });

  it("to someone with nothing is what the household lives on that year", () => {
    const par: Hushall = { ...ENKEL, tillAr: AR, personer: [tom, tom] };
    expect(projiceraHushall(par).result.haller).toBe(false);
    const row = slut(med(par, { ar: AR, typ: "in", belopp: KR(400_000), person: 1 }), AR);
    expect(row.underskott).toBe(0);
    expect(row.tillgangarVidAretsSlut).toBeLessThanOrEqual(KR(100_000));
    expect(row.tillgangarVidAretsSlut).toBeGreaterThan(KR(99_000));
  });

  it("into an empty kapitalförsäkring is taxed as a premium, out of the premium", () => {
    // The tax on a premium paid in the second half of the year cannot come out of a policy
    // with nothing in it, so it comes out of the money on its way in.
    const kf: Hushall = {
      ...ENKEL,
      personer: ENKEL.personer.map((p) => ({
        ...p,
        isk: ore(0),
        sparandePerAr: ore(0),
        sparaI: "kf" as const,
      })),
    };
    const row = slut(med(kf, { ar: AR, typ: "in", belopp: KR(5_000_000) }), AR);
    const p = row.personer[0];
    if (!p) throw new Error("no person");
    expect(p.kapitalskatt).toBeGreaterThan(KR(10_000));
    // The deduction for the skattefria grundnivån that nothing used gives a skattereduktion,
    // which is paid in as well.
    expect(p.kfVidAretsSlut).toBe(
      sumOre([subOre(KR(5_000_000), p.kapitalskatt), p.skattereduktionKapital]),
    );
  });
});

describe("the money adds up", () => {
  // One person with only an ISK and no return: what the year ends with is what it began with,
  // plus the saving and the money in, less the money out that the savings paid and the tax.
  it.each([
    ["nothing", []],
    ["in", [{ ar: AR, typ: "in", belopp: KR(250_000) }]],
    ["out, less than the saving", [{ ar: AR, typ: "ut", belopp: KR(60_000) }]],
    ["out, more than the saving", [{ ar: AR, typ: "ut", belopp: KR(300_000) }]],
    ["out, more than the savings", [{ ar: AR, typ: "ut", belopp: KR(900_000) }]],
    [
      "both",
      [
        { ar: AR, typ: "in", belopp: KR(100_000) },
        { ar: AR, typ: "ut", belopp: KR(450_000) },
      ],
    ],
  ] as const)("with %s", (_namn, handelser) => {
    const row = slut(med(ENKEL, ...handelser), AR);
    const p = row.personer[0];
    if (!p) throw new Error("no person");
    const in_ = sumOre([row.tillgangarVidAretsIngang, KR(120_000), row.engangsbeloppIn]);
    const ut = sumOre([
      subOre(row.engangsbeloppUt, row.engangsbeloppUrLon),
      subOre(p.kapitalskatt, p.skattereduktionKapital),
    ]);
    expect(row.underskott).toBe(0);
    expect(row.tillgangarVidAretsSlut).toBe(subOre(in_, ut));
  });
});

describe("validation", () => {
  it("refuses a year outside the plan, a negative amount, an unknown kind and a person who is not there", () => {
    expect(() => projiceraHushall(med(ENKEL, { ar: AR - 1, typ: "in", belopp: KR(1) }))).toThrow(
      RangeError,
    );
    expect(() => projiceraHushall(med(ENKEL, { ar: AR, typ: "ut", belopp: ore(-1) }))).toThrow(
      RangeError,
    );
    expect(() =>
      projiceraHushall(med(ENKEL, { ar: AR, typ: "in", belopp: KR(1), person: 1 })),
    ).toThrow(RangeError);
    expect(() =>
      projiceraHushall(med(ENKEL, { ar: AR, typ: "IN" as "in", belopp: KR(1) })),
    ).toThrow(RangeError);
  });
});

describe("the runs through history", () => {
  it("include the one-off amounts", () => {
    const pensionar: Hushall = {
      ...ENKEL,
      tillAr: AR + 19,
      personer: [{ ...tom, isk: KR(6_000_000) }],
    };
    const val = { aktieandel: rateFromDecimal("0.6"), ovrigRealAvkastning: rateFromDecimal("0") };
    const utan = historiskaForlopp(pensionar, val).result;
    const med_ = historiskaForlopp(
      med(pensionar, { ar: AR + 1, typ: "ut", belopp: KR(3_500_000) }),
      val,
    ).result;
    expect(med_.antalSomHaller).toBeLessThan(utan.antalSomHaller);
  });
});

describe.each(HUSHALL.map((h) => [h.namn, h] as const))("%s", (_namn, test) => {
  const h = bygg(test, AR, "3.5");
  const utan = projiceraHushall(h).result;
  const ar = AR + 3;

  it("an empty list of one-off amounts changes nothing", () => {
    expect(projiceraHushall(med(h)).result).toEqual(utan);
  });

  it("money in never leaves the household with less, in any year", () => {
    const r = projiceraHushall(med(h, { ar, typ: "in", belopp: KR(300_000) })).result;
    r.ar.forEach((row, i) => {
      expect(row.tillgangarVidAretsSlut).toBeGreaterThanOrEqual(
        utan.ar[i]?.tillgangarVidAretsSlut ?? Infinity,
      );
    });
    expect(r.forstaUnderskottAr ?? Infinity).toBeGreaterThanOrEqual(
      utan.forstaUnderskottAr ?? Infinity,
    );
  });

  it("money out never leaves the household with more, and no account goes below zero", () => {
    const r = projiceraHushall(med(h, { ar, typ: "ut", belopp: KR(300_000) })).result;
    r.ar.forEach((row, i) => {
      expect(row.tillgangarVidAretsSlut).toBeLessThanOrEqual(
        (utan.ar[i]?.tillgangarVidAretsSlut ?? 0) + 100,
      );
      for (const p of row.personer) {
        expect(
          Math.min(p.iskVidAretsSlut, p.kfVidAretsSlut, p.afVidAretsSlut),
        ).toBeGreaterThanOrEqual(0);
      }
    });
    expect(r.forstaUnderskottAr ?? Infinity).toBeLessThanOrEqual(
      utan.forstaUnderskottAr ?? Infinity,
    );
  });

  it("the same amount in and out in one year changes nothing", () => {
    for (const person of h.personer.map((_, i) => i)) {
      const r = projiceraHushall(
        med(
          h,
          { ar, typ: "in", belopp: KR(300_000), person },
          { ar, typ: "ut", belopp: KR(300_000) },
        ),
      ).result;
      expect(r.ar.map((y) => y.tillgangarVidAretsSlut)).toEqual(
        utan.ar.map((y) => y.tillgangarVidAretsSlut),
      );
    }
  });
});
