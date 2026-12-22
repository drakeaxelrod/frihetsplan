// The projection's own arithmetic, checked by hand on cases small enough to follow. Tax amounts
// come from @frihetsplan/rules, which is tested against Skatteverket's tables; here they are
// either zero by construction or taken from the engine and checked for consistency.
import {
  begravningsavgiftssats,
  inkomstskatt,
  iskSkatt,
  ore,
  oreFromSek,
  rateFromDecimal,
  rateFromPercent,
} from "@frihetsplan/rules";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { projicera, tidigasteSlutaJobbaAlder, type Plan } from "../src/projektion";

const kr = (s: string) => oreFromSek(s);
const KI = rateFromPercent("32");
const BEGR = begravningsavgiftssats(2027);

/** Already stopped, 70 years old at the start, no pension, small savings: no tax at all. */
const utanSkatt: Plan = {
  startAr: 2027,
  regelAr: 2027,
  fodelsear: 1957,
  slutaJobbaAlder: 65,
  tillAlder: 72,
  lonPerAr: ore(0),
  sparandePerAr: ore(0),
  utgifterPerAr: kr("100000"),
  isk: kr("250000"),
  pensioner: [],
  realAvkastning: rateFromDecimal("0"),
  kommunalSkattesats: KI,
  begravningsavgiftssats: BEGR,
};

describe("projicera, by hand", () => {
  it("no return: 250 000 covers two years of 100 000 and half of the third", () => {
    const { result } = projicera(utanSkatt);
    expect(result.ar.map((y) => y.iskVidAretsSlut)).toEqual([kr("150000"), kr("50000"), ore(0)]);
    expect(result.ar.map((y) => y.underskott)).toEqual([ore(0), ore(0), kr("50000")]);
    expect(result.haller).toBe(false);
    expect(result.forstaUnderskottAr).toBe(2029);
    expect(result.ar.map((y) => y.alder)).toEqual([70, 71, 72]);
  });

  it("10 % return applies to what is left after the year's withdrawal", () => {
    const { result } = projicera({ ...utanSkatt, realAvkastning: rateFromDecimal("0.1") });
    // (250 000 - 100 000) x 1,1 = 165 000; (165 000 - 100 000) x 1,1 = 71 500; then short 28 500.
    expect(result.ar.map((y) => y.iskVidAretsSlut)).toEqual([kr("165000"), kr("71500"), ore(0)]);
    expect(result.ar[2]?.underskott).toBe(kr("28500"));
  });

  it("a negative return shrinks the balance", () => {
    const { result } = projicera({ ...utanSkatt, realAvkastning: rateFromDecimal("-0.5") });
    expect(result.ar[0]?.iskVidAretsSlut).toBe(kr("75000"));
  });

  it("a pension that starts later ends the withdrawals, and surplus is saved", () => {
    const { result } = projicera({
      ...utanSkatt,
      tillAlder: 73,
      isk: kr("200000"),
      // Low enough that no tax is paid on it with the higher grundavdrag.
      pensioner: [{ namn: "allman", franAlder: 72, beloppPerAr: kr("60000") }],
      utgifterPerAr: kr("50000"),
    });
    const [a70, a71, a72] = result.ar;
    expect(a70?.pension).toBe(0);
    expect(a71?.iskVidAretsSlut).toBe(kr("100000"));
    expect(a72?.pension).toBe(kr("60000"));
    expect(a72?.skatt).toBe(0);
    expect(a72?.uttag).toBe(0);
    expect(a72?.insattning).toBe(kr("10000"));
    expect(a72?.iskVidAretsSlut).toBe(kr("110000"));
    expect(result.haller).toBe(true);
  });

  it("a pension with an end age stops being paid", () => {
    const { result } = projicera({
      ...utanSkatt,
      tillAlder: 73,
      isk: kr("1000000"),
      pensioner: [
        { namn: "tjanstepension", franAlder: 70, tillAlder: 72, beloppPerAr: kr("60000") },
      ],
    });
    expect(result.ar.map((y) => y.pension)).toEqual([kr("60000"), kr("60000"), ore(0), ore(0)]);
  });
});

describe("projicera, with tax", () => {
  const arbetande: Plan = {
    startAr: 2027,
    regelAr: 2027,
    fodelsear: 1977,
    slutaJobbaAlder: 60,
    tillAlder: 90,
    lonPerAr: kr("600000"),
    sparandePerAr: kr("120000"),
    utgifterPerAr: kr("300000"),
    isk: kr("2000000"),
    pensioner: [
      { namn: "tjanstepension", franAlder: 60, tillAlder: 70, beloppPerAr: kr("180000") },
      { namn: "allman", franAlder: 67, beloppPerAr: kr("240000") },
    ],
    realAvkastning: rateFromDecimal("0.03"),
    kommunalSkattesats: KI,
    begravningsavgiftssats: BEGR,
  };

  it("a working year: wage taxed by the engine; ISK tax is paid out of the year's savings", () => {
    const { result } = projicera(arbetande);
    const first = result.ar[0];
    const skatt = inkomstskatt(2027, {
      fodelsear: 1977,
      arbetsinkomst: kr("600000"),
      pensionsinkomst: ore(0),
      kommunalSkattesats: KI,
      begravningsavgiftssats: BEGR,
    }).result;
    // The year's deposit is in the ISK's tax base (inkomstskattelagen 42 kap. 37 §).
    const isk = iskSkatt(2027, {
      konton: [
        {
          kvartalsvarden: [kr("2000000"), kr("2000000"), kr("2000000"), kr("2000000")],
          insattningar: kr("120000"),
        },
      ],
      kfUnderlag: ore(0),
    }).result.skatt;
    expect(first?.arbetar).toBe(true);
    expect(first?.skatt).toBe(skatt.skatt);
    expect(first?.kapitalskatt).toBe(isk);
    // Nothing is taken out of the account: 2 000 000 x 1,03 + (120 000 - ISK tax).
    expect(first?.uttag).toBe(0);
    expect(first?.insattning).toBe(kr("120000") - isk);
    expect(first?.iskVidAretsSlut).toBe(ore(2_060_000_00 + 120_000_00 - isk));
  });

  it("taxes each year at the person's age in that year, not their age in the rules year", () => {
    const { result } = projicera(arbetande);
    const at75 = result.ar.find((y) => y.alder === 75);
    const direct = inkomstskatt(2027, {
      fodelsear: 2027 - 75,
      arbetsinkomst: ore(0),
      pensionsinkomst: kr("240000"),
      kommunalSkattesats: KI,
      begravningsavgiftssats: BEGR,
    }).result;
    expect(at75?.pension).toBe(kr("240000"));
    expect(at75?.skatt).toBe(direct.skatt);
  });

  it("stops the wage at the chosen age and starts each pension at its age", () => {
    const { result } = projicera(arbetande);
    const at = (alder: number) => result.ar.find((y) => y.alder === alder);
    expect(at(59)?.lon).toBe(kr("600000"));
    expect(at(60)?.lon).toBe(0);
    expect(at(60)?.pension).toBe(kr("180000"));
    expect(at(67)?.pension).toBe(kr("420000"));
    expect(at(70)?.pension).toBe(kr("240000"));
  });

  it("every year's trace names the rules year and the assumptions, with the tax steps inside", () => {
    const { trace } = projicera(arbetande);
    expect(trace).toHaveLength(arbetande.tillAlder - 50 + 1);
    expect(trace[0]?.inputs["regler"]).toBe("income year 2027, held constant");
    expect(trace[0]?.steps?.some((s) => s.kind === "inkomstskatt.jobbskatteavdrag")).toBe(true);
  });

  it("finds the earliest age at which the plan holds", () => {
    const rest: Omit<Plan, "slutaJobbaAlder"> = arbetande;
    const alder = tidigasteSlutaJobbaAlder(rest, 50, 70);
    expect(alder).not.toBeNull();
    if (alder === null) return;
    expect(projicera({ ...rest, slutaJobbaAlder: alder }).result.haller).toBe(true);
    if (alder > 50) {
      expect(projicera({ ...rest, slutaJobbaAlder: alder - 1 }).result.haller).toBe(false);
    }
  });

  it("returns null when no age in the range works", () => {
    const rest: Omit<Plan, "slutaJobbaAlder"> = arbetande;
    expect(tidigasteSlutaJobbaAlder({ ...rest, utgifterPerAr: kr("5000000") }, 50, 55)).toBeNull();
  });

  it("rejects negative amounts and impossible ranges", () => {
    expect(() => projicera({ ...arbetande, isk: ore(-1) })).toThrow();
    expect(() => projicera({ ...arbetande, tillAlder: 40 })).toThrow();
  });
});

describe("properties", () => {
  const base: Plan = {
    startAr: 2027,
    regelAr: 2027,
    fodelsear: 1970,
    slutaJobbaAlder: 62,
    tillAlder: 90,
    lonPerAr: kr("500000"),
    sparandePerAr: kr("60000"),
    utgifterPerAr: kr("280000"),
    isk: kr("1500000"),
    pensioner: [{ namn: "allman", franAlder: 67, beloppPerAr: kr("230000") }],
    realAvkastning: rateFromDecimal("0.02"),
    kommunalSkattesats: KI,
    begravningsavgiftssats: BEGR,
  };
  const slut = (plan: Plan) => {
    const r = projicera(plan).result;
    return { haller: r.haller, sista: r.ar.at(-1)?.iskVidAretsSlut ?? ore(0) };
  };

  it("more savings at the start never makes the plan worse", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 5_000_000 }),
        fc.integer({ min: 0, max: 2_000_000 }),
        (a, extra) => {
          const low = slut({ ...base, isk: ore(a * 100) });
          const high = slut({ ...base, isk: ore((a + extra) * 100) });
          return (!low.haller || high.haller) && high.sista >= low.sista;
        },
      ),
      { numRuns: 40 },
    );
  });

  it("stopping later never makes the plan worse", () => {
    fc.assert(
      fc.property(fc.integer({ min: 57, max: 69 }), (alder) => {
        const early = slut({ ...base, slutaJobbaAlder: alder });
        const late = slut({ ...base, slutaJobbaAlder: alder + 1 });
        return !early.haller || late.haller;
      }),
      { numRuns: 13 },
    );
  });

  it("balances are never negative and money taken out never exceeds what was there", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 3_000_000 }),
        fc.integer({ min: -20, max: 10 }),
        (a, pct) => {
          const r = projicera({
            ...base,
            isk: ore(a * 100),
            realAvkastning: rateFromPercent(String(pct)),
          }).result;
          return r.ar.every((y) => y.iskVidAretsSlut >= 0 && y.uttag <= y.tillgangarVidAretsIngang);
        },
      ),
      { numRuns: 40 },
    );
  });
});
