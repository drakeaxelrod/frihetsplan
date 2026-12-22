// The household projection, checked by hand on cases small enough to follow. A household of one
// is covered by projektion.test.ts and konton.test.ts, which run through the same code.
import {
  begravningsavgiftssats,
  inkomstskatt,
  ore,
  oreFromSek,
  rateFromDecimal,
  rateFromPercent,
  sumOre,
} from "@frihetsplan/rules";
import { describe, expect, it } from "vitest";
import { projiceraHushall, tidigasteSlutaJobbaAr, type Hushall, type Person } from "../src/hushall";
import { projicera } from "../src/projektion";

const kr = (s: string) => oreFromSek(s);
const KI = rateFromPercent("32");
const BEGR = begravningsavgiftssats(2027);

/** Already stopped, 70 at the start, no pension, small savings: no tax at all. */
const utanInkomst: Person = {
  fodelsear: 1957,
  slutaJobbaAlder: 65,
  lonPerAr: ore(0),
  sparandePerAr: ore(0),
  isk: kr("250000"),
  pensioner: [],
};

const bas: Omit<Hushall, "personer" | "utgifterPerAr"> = {
  startAr: 2027,
  regelAr: 2027,
  tillAr: 2029,
  realAvkastning: rateFromDecimal("0"),
  kommunalSkattesats: KI,
  begravningsavgiftssats: BEGR,
};

describe("projiceraHushall, by hand", () => {
  it("two identical people with twice the spending are two single plans", () => {
    const { result } = projiceraHushall({
      ...bas,
      personer: [utanInkomst, utanInkomst],
      utgifterPerAr: kr("200000"),
    });
    const ensam = projicera({
      startAr: bas.startAr,
      regelAr: bas.regelAr,
      realAvkastning: bas.realAvkastning,
      kommunalSkattesats: KI,
      begravningsavgiftssats: BEGR,
      ...utanInkomst,
      tillAlder: 72,
      utgifterPerAr: kr("100000"),
    }).result;
    for (const [i, row] of result.ar.entries()) {
      for (const person of row.personer) {
        expect(person.iskVidAretsSlut).toBe(ensam.ar[i]?.iskVidAretsSlut);
        expect(person.uttag).toBe(ensam.ar[i]?.uttag);
      }
    }
    // 250 000 each covers 100 000 each for two years and half of the third.
    expect(result.ar.map((y) => y.underskott)).toEqual([ore(0), ore(0), kr("100000")]);
    expect(result.forstaUnderskottAr).toBe(2029);
  });

  it("what is missing is divided in proportion to each person's savings", () => {
    const { result } = projiceraHushall({
      ...bas,
      tillAr: 2027,
      personer: [
        { ...utanInkomst, isk: kr("300000") },
        { ...utanInkomst, isk: kr("100000") },
      ],
      utgifterPerAr: kr("100000"),
    });
    expect(result.ar[0]?.personer.map((p) => p.uttag)).toEqual([kr("75000"), kr("25000")]);
    expect(result.ar[0]?.saknasForUtgifter).toBe(kr("100000"));
  });

  it("when one person's savings run out the other's cover the rest", () => {
    const { result } = projiceraHushall({
      ...bas,
      tillAr: 2028,
      personer: [
        { ...utanInkomst, isk: kr("300000") },
        { ...utanInkomst, isk: ore(0) },
      ],
      utgifterPerAr: kr("100000"),
    });
    expect(result.ar.map((y) => y.personer[0]?.iskVidAretsSlut)).toEqual([
      kr("200000"),
      kr("100000"),
    ]);
    expect(result.haller).toBe(true);
  });

  it("an ordinary account that cannot cover its share after tax passes the rest on", () => {
    // Person 1 has only an ordinary account worth 100 000 that cost 0: selling all of it gives
    // 70 000 after 30 % tax on the gain. Person 2 has 100 000 on ISK. Spending 160 000 is
    // divided 80 000 each; person 1 is short, and that comes from person 2's ISK.
    const { result } = projiceraHushall({
      ...bas,
      tillAr: 2027,
      personer: [
        { ...utanInkomst, isk: ore(0), af: { varde: kr("100000"), omkostnadsbelopp: ore(0) } },
        { ...utanInkomst, isk: kr("100000") },
      ],
      utgifterPerAr: kr("160000"),
    });
    const [p1, p2] = result.ar[0]?.personer ?? [];
    expect(p1?.afVidAretsSlut).toBe(ore(0));
    // Person 1 also owes tax on the funds' schablonintäkt, so the capital tax is 30 000 plus
    // that, and person 1 is short by 10 000 plus that. Person 2 pays 80 000 and the shortage.
    const schablonskatt = (p1?.kapitalskatt ?? ore(0)) - kr("30000");
    expect(schablonskatt).toBeGreaterThanOrEqual(0);
    expect(schablonskatt).toBeLessThan(kr("1000"));
    expect(result.ar[0]?.underskott).toBe(ore(0));
    expect(p2?.uttag).toBe(kr("90000") + schablonskatt);
    expect(sumOre([p1?.uttag ?? ore(0), p2?.uttag ?? ore(0)])).toBe(
      sumOre([kr("160000"), p1?.kapitalskatt ?? ore(0), p2?.kapitalskatt ?? ore(0)]),
    );
  });

  it("while both work each pays in their own savings and spending is not modelled", () => {
    const arbetar: Person = {
      fodelsear: 1987,
      slutaJobbaAlder: 65,
      lonPerAr: kr("480000"),
      sparandePerAr: kr("60000"),
      isk: ore(0),
      pensioner: [],
    };
    const { result } = projiceraHushall({
      ...bas,
      tillAr: 2027,
      personer: [arbetar, { ...arbetar, sparandePerAr: kr("24000") }],
      utgifterPerAr: kr("900000"),
    });
    expect(result.ar[0]?.saknasForUtgifter).toBe(ore(0));
    // The deposit is in the ISK's tax base, so the tax on it comes out of the deposit; a
    // skattereduktion for the unused grundnivå may be added. Both effects are small.
    const [p1, p2] = result.ar[0]?.personer ?? [];
    expect(p1?.iskVidAretsSlut).toBeGreaterThan(kr("59000"));
    expect(p1?.iskVidAretsSlut).toBeLessThan(kr("61000"));
    expect(p2?.iskVidAretsSlut).toBeGreaterThan(kr("23000"));
    expect(p2?.iskVidAretsSlut).toBeLessThan(kr("25000"));
  });

  it("from the year one has stopped, the other's whole wage after tax counts", () => {
    const arbetar: Person = {
      fodelsear: 1987,
      slutaJobbaAlder: 65,
      lonPerAr: kr("480000"),
      sparandePerAr: kr("60000"),
      isk: ore(0),
      pensioner: [],
    };
    const efterSkatt = inkomstskatt(2027, {
      fodelsear: 1987,
      arbetsinkomst: kr("480000"),
      pensionsinkomst: ore(0),
      kommunalSkattesats: KI,
      begravningsavgiftssats: BEGR,
    }).result.efterSkatt;
    const utgifter = kr("500000");
    const { result } = projiceraHushall({
      ...bas,
      tillAr: 2027,
      personer: [arbetar, { ...utanInkomst, isk: kr("1000000") }],
      utgifterPerAr: utgifter,
    });
    const row = result.ar[0];
    expect(row?.saknasForUtgifter).toBe(utgifter - efterSkatt);
    // The person who works has no savings, so all of it comes from the other's accounts.
    expect(row?.personer[0]?.uttag).toBe(ore(0));
    expect(row?.personer[1]?.uttag).toBeGreaterThanOrEqual(utgifter - efterSkatt);
    expect(row?.underskott).toBe(ore(0));
  });

  it("income beyond the spending is saved by the people who earned it", () => {
    const pensionar: Person = {
      ...utanInkomst,
      isk: ore(0),
      pensioner: [{ namn: "allman", franAlder: 67, beloppPerAr: kr("300000") }],
    };
    const { result } = projiceraHushall({
      ...bas,
      tillAr: 2027,
      personer: [pensionar, { ...utanInkomst, isk: ore(0) }],
      utgifterPerAr: kr("100000"),
    });
    const [p1, p2] = result.ar[0]?.personer ?? [];
    expect(p1?.insattning).toBeGreaterThan(kr("100000"));
    expect(p2?.insattning).toBe(ore(0));
    expect(result.ar[0]?.saknasForUtgifter).toBe(ore(0));
  });

  it("traces a year of two people as one household step with a step per person", () => {
    const { trace } = projiceraHushall({
      ...bas,
      tillAr: 2027,
      personer: [utanInkomst, utanInkomst],
      utgifterPerAr: kr("200000"),
    });
    expect(trace).toHaveLength(1);
    expect(trace[0]?.kind).toBe("projektion.hushallsar");
    expect(trace[0]?.steps?.map((s) => [s.kind, s.inputs["person"]])).toEqual([
      ["projektion.ar", 1],
      ["projektion.ar", 2],
    ]);
  });

  it("rejects a household of none or of three", () => {
    expect(() => projiceraHushall({ ...bas, personer: [], utgifterPerAr: ore(0) })).toThrow();
    expect(() =>
      projiceraHushall({
        ...bas,
        personer: [utanInkomst, utanInkomst, utanInkomst],
        utgifterPerAr: ore(0),
      }),
    ).toThrow();
  });
});

describe("tidigasteSlutaJobbaAr", () => {
  const arbetar: Person = {
    fodelsear: 1970,
    slutaJobbaAlder: 70,
    lonPerAr: kr("480000"),
    sparandePerAr: kr("60000"),
    isk: kr("1500000"),
    pensioner: [{ namn: "allman", franAlder: 67, beloppPerAr: kr("240000") }],
  };
  const hushall: Hushall = {
    ...bas,
    tillAr: 2060,
    personer: [arbetar, { ...arbetar, fodelsear: 1972 }],
    utgifterPerAr: kr("480000"),
    realAvkastning: rateFromDecimal("0.03"),
  };

  it("finds a year from which the plan holds, and the year before does not", () => {
    const ar = tidigasteSlutaJobbaAr(hushall, 2027, 2040);
    expect(ar).not.toBeNull();
    if (ar === null) return;
    const stoppa = (y: number): Hushall => ({
      ...hushall,
      personer: hushall.personer.map((p) => ({ ...p, slutaJobbaAlder: y - p.fodelsear })),
    });
    expect(projiceraHushall(stoppa(ar)).result.haller).toBe(true);
    expect(ar).toBeGreaterThan(2027);
    expect(projiceraHushall(stoppa(ar - 1)).result.haller).toBe(false);
  });

  it("a fall in the markets the year they stop never makes it earlier", () => {
    const utan = tidigasteSlutaJobbaAr(hushall, 2027, 2040);
    const med = tidigasteSlutaJobbaAr(hushall, 2027, 2040, rateFromPercent("30"));
    expect(utan).not.toBeNull();
    expect(med === null || (utan !== null && med >= utan)).toBe(true);
  });
});

describe("projiceraHushall, edges", () => {
  const medFonder: Person = {
    ...utanInkomst,
    isk: ore(0),
    af: { varde: kr("400000"), omkostnadsbelopp: kr("200000") },
  };

  it("one person called directly has a flat trace without a person number", () => {
    const { trace } = projiceraHushall({
      ...bas,
      tillAr: 2027,
      personer: [utanInkomst],
      utgifterPerAr: kr("100000"),
    });
    expect(trace.map((s) => s.kind)).toEqual(["projektion.ar"]);
    expect(trace[0]?.inputs["person"]).toBeUndefined();
  });

  it("two people without savings: all of the spending is an underskott", () => {
    const tom = { ...utanInkomst, isk: ore(0) };
    const { result } = projiceraHushall({
      ...bas,
      tillAr: 2027,
      personer: [tom, tom],
      utgifterPerAr: kr("100000"),
    });
    expect(result.ar[0]?.underskott).toBe(kr("100000"));
    expect(result.haller).toBe(false);
  });

  it("an ordinary account sold twice in a year is taxed on the whole gain once", () => {
    // Person 1 has funds worth 100 000 that cost nothing: their share of the spending (a fifth,
    // 76 000) is more than the 70 000 the account gives after tax. Person 2's account is half
    // gain. Person 2 sells for their own share, then again for what person 1 lacked.
    const { result, trace } = projiceraHushall({
      ...bas,
      tillAr: 2027,
      personer: [
        { ...utanInkomst, isk: ore(0), af: { varde: kr("100000"), omkostnadsbelopp: ore(0) } },
        medFonder,
      ],
      utgifterPerAr: kr("380000"),
    });
    const [p1, p2] = result.ar[0]?.personer ?? [];
    expect(result.ar[0]?.underskott).toBe(ore(0));
    expect(p1?.afVidAretsSlut).toBe(ore(0));
    // Everything that left the accounts went to spending or to tax.
    expect(sumOre([p1?.uttag ?? ore(0), p2?.uttag ?? ore(0)])).toBe(
      sumOre([kr("380000"), p1?.kapitalskatt ?? ore(0), p2?.kapitalskatt ?? ore(0)]),
    );
    const steg = trace[0]?.steps?.[1]?.inputs;
    expect(steg?.["tackt_for_den_andra"]).toBeGreaterThan(kr("6000"));
    // Half of what person 2 sold is gain, taxed at the capital tax rate (30 % in 2027: 15 % of
    // the sale), whether it was sold in one go or two. Rounding is a few öre at most.
    const salt = Number(steg?.["salt_fran_vanligt_konto"]);
    const skatt = Number(steg?.["skatt_pa_vinst_vid_forsaljning"]);
    expect(Math.abs(skatt * 100 - salt * 15)).toBeLessThanOrEqual(500);
  });

  it("a fall in the markets hits both people's accounts the same year", () => {
    const { result } = projiceraHushall({
      ...bas,
      tillAr: 2027,
      personer: [utanInkomst, { ...utanInkomst, isk: ore(0), kf: kr("100000") }],
      utgifterPerAr: ore(0),
      borsfall: { ar: 2027, andel: rateFromPercent("50") },
    });
    expect(result.ar[0]?.tillgangarVidAretsIngang).toBe(kr("175000"));
  });

  it("each person's pension starts at their own age", () => {
    const pension = [{ namn: "allman", franAlder: 67, beloppPerAr: kr("120000") }];
    const { result } = projiceraHushall({
      ...bas,
      startAr: 2027,
      tillAr: 2028,
      personer: [
        { ...utanInkomst, fodelsear: 1960, pensioner: pension },
        { ...utanInkomst, fodelsear: 1961, pensioner: pension },
      ],
      utgifterPerAr: ore(0),
    });
    expect(result.ar.map((y) => y.personer.map((p) => p.pension))).toEqual([
      [kr("120000"), ore(0)],
      [kr("120000"), kr("120000")],
    ]);
  });
});

describe("tidigasteSlutaJobbaAr, edges", () => {
  const fattig: Hushall = {
    ...bas,
    tillAr: 2060,
    personer: [
      {
        fodelsear: 1990,
        slutaJobbaAlder: 30,
        lonPerAr: kr("300000"),
        sparandePerAr: ore(0),
        isk: ore(0),
        pensioner: [],
      },
    ],
    utgifterPerAr: kr("300000"),
  };

  it("is null when the plan does not hold even at the last year tried", () => {
    expect(tidigasteSlutaJobbaAr(fattig, 2027, 2040)).toBeNull();
  });

  it("ignores the typed age: everyone works until the year tried", () => {
    // With the typed age (30, already passed) the plan fails from the first year; working to
    // 2060, the last year of the plan, it holds.
    expect(tidigasteSlutaJobbaAr({ ...fattig, utgifterPerAr: ore(0) }, 2027, 2060)).toBe(2027);
    expect(tidigasteSlutaJobbaAr(fattig, 2061 - 1, 2060)).toBeNull();
  });

  it("rejects a range outside the plan", () => {
    expect(() => tidigasteSlutaJobbaAr(fattig, 2020, 2040)).toThrow(RangeError);
    expect(() => tidigasteSlutaJobbaAr(fattig, 2027, 2061)).toThrow(RangeError);
  });
});

describe("someone without a wage", () => {
  it("is not counted as working, so the household's spending is modelled from the start", () => {
    const utanLon: Person = { ...utanInkomst, fodelsear: 1990, slutaJobbaAlder: 60 };
    const { result } = projiceraHushall({
      ...bas,
      tillAr: 2027,
      personer: [utanLon],
      utgifterPerAr: kr("100000"),
    });
    expect(result.ar[0]?.personer[0]?.arbetar).toBe(false);
    expect(result.ar[0]?.saknasForUtgifter).toBe(kr("100000"));
    expect(result.ar[0]?.personer[0]?.iskVidAretsSlut).toBe(kr("150000"));
  });
});
