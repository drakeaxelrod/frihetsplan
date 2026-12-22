// The historical data is checked against figures stated in its source, and the runs against
// cases small enough to follow.
import {
  begravningsavgiftssats,
  ore,
  oreFromSek,
  rateFromDecimal,
  rateFromPercent,
  rateToString,
} from "@frihetsplan/rules";
import { describe, expect, it } from "vitest";
import { AKTIEAVKASTNING_SVERIGE } from "../data/aktieavkastning";
import {
  ANTAL_BLOCKFORLOPP,
  BLOCKLANGD,
  historiskaAvkastningar,
  historiskaForlopp,
} from "../src/historik";
import type { Hushall } from "../src/hushall";

const kr = (s: string) => oreFromSek(s);
const data = AKTIEAVKASTNING_SVERIGE.real;

describe("Swedish stock returns 1871 to 2012", () => {
  it("covers every year once", () => {
    const years = Object.keys(data).map(Number);
    expect(years).toHaveLength(142);
    expect(Math.min(...years)).toBe(1871);
    expect(Math.max(...years)).toBe(2012);
  });

  // Table II.A6.2, real stock return index: 2007 397.464, 2008 238.989; 1917 1.509,
  // 1918 0.867; 2011 378.747, 2012 442.586.
  it("matches single years computed from the published index", () => {
    expect(data[2008]).toBe("-0.3987");
    expect(data[1918]).toBe("-0.4254");
    expect(data[2012]).toBe("0.1686");
  });

  // Waldenström (2014), Table 6.1 (book p. 242): real total return 1870-2012, arithmetic
  // average 7.9 % and geometric average 6.1 %.
  it("matches the averages stated in the source", () => {
    const values = Object.values(data).map(Number);
    const arithmetic = values.reduce((a, b) => a + b, 0) / values.length;
    const geometric = Math.exp(values.reduce((a, v) => a + Math.log(1 + v), 0) / values.length) - 1;
    expect((arithmetic * 100).toFixed(1)).toBe("7.9");
    expect((geometric * 100).toFixed(1)).toBe("6.1");
  });
});

describe("historiskaAvkastningar", () => {
  it("gives one path per stretch that fits inside the data", () => {
    const paths = historiskaAvkastningar(40, {
      aktieandel: rateFromDecimal("1"),
      ovrigRealAvkastning: rateFromDecimal("0"),
    });
    expect(paths).toHaveLength(142 - 40 + 1);
    expect(paths[0]?.historisktStartAr).toBe(1871);
    expect(paths.at(-1)?.historisktStartAr).toBe(1973);
    expect(paths.every((p) => p.perAr.length === 40)).toBe(true);
  });

  it("mixes the stock return with a fixed return on the rest", () => {
    // 2008: 60 % x -39.87 % + 40 % x 1 % = -23.522 %.
    const [path] = historiskaAvkastningar(142, {
      aktieandel: rateFromPercent("60"),
      ovrigRealAvkastning: rateFromPercent("1"),
    });
    const r2008 = path?.perAr[2008 - 1871];
    expect(r2008 && Number(r2008.numerator) / 10 ** r2008.scale).toBeCloseTo(-0.23522, 10);
  });

  it("has no path for a plan longer than the data, and rejects a share outside 0 to 1", () => {
    const val = { aktieandel: rateFromDecimal("1"), ovrigRealAvkastning: rateFromDecimal("0") };
    expect(historiskaAvkastningar(143, val)).toEqual([]);
    expect(() =>
      historiskaAvkastningar(10, { ...val, aktieandel: rateFromDecimal("1.5") }),
    ).toThrow();
  });
});

describe("historiskaForlopp", () => {
  /** Already stopped, no income: 1 000 000 on ISK and 60 000 a year to live on for 30 years. */
  const hushall: Hushall = {
    startAr: 2027,
    regelAr: 2027,
    tillAr: 2056,
    personer: [
      {
        fodelsear: 1962,
        slutaJobbaAlder: 65,
        lonPerAr: ore(0),
        sparandePerAr: ore(0),
        isk: kr("1000000"),
        pensioner: [],
      },
    ],
    utgifterPerAr: kr("60000"),
    realAvkastning: rateFromDecimal("0"),
    kommunalSkattesats: rateFromPercent("32"),
    begravningsavgiftssats: begravningsavgiftssats(2027),
  };
  const bara = { aktieandel: rateFromDecimal("0"), ovrigRealAvkastning: rateFromDecimal("0") };

  it("with nothing in stocks every run is the same plan", () => {
    const { result } = historiskaForlopp(hushall, bara);
    expect(result.antal).toBe(142 - 30 + 1);
    const first = result.forlopp[0]?.tillgangarVidAretsSlut;
    expect(result.forlopp.every((f) => f.tillgangarVidAretsSlut.join() === first?.join())).toBe(
      true,
    );
    expect(result.percentiler[5]?.p10).toBe(result.percentiler[5]?.p90);
  });

  it("with everything in stocks the runs differ, and the percentiles are in order", () => {
    const { result, trace } = historiskaForlopp(hushall, {
      aktieandel: rateFromDecimal("1"),
      ovrigRealAvkastning: rateFromDecimal("0"),
    });
    expect(result.antalSomHaller).toBeGreaterThan(0);
    expect(result.antalSomHaller).toBeLessThanOrEqual(result.antal);
    for (const p of result.percentiler) {
      expect(p.p10).toBeLessThanOrEqual(p.median);
      expect(p.median).toBeLessThanOrEqual(p.p90);
    }
    // The first plan year of the run that starts in 1918 loses 42.54 % after the withdrawal.
    const y1918 = result.forlopp.find((f) => f.historisktStartAr === 1918);
    expect(y1918?.tillgangarVidAretsSlut[0]).toBeLessThan(kr("545000"));
    expect(y1918?.tillgangarVidAretsSlut[0]).toBeGreaterThan(kr("535000"));
    expect(result.dataFranAr).toBe(1871);
    expect(result.dataTillAr).toBe(2012);
    expect(trace[0]?.inputs["antal_forlopp"]).toBe(result.antal);
    expect(trace[0]?.output).toBe(result.antalSomHaller);
  });

  it("leaves out a fall in the markets typed into the plan", () => {
    const utan = historiskaForlopp(hushall, bara).result;
    const med = historiskaForlopp(
      { ...hushall, borsfall: { ar: 2027, andel: rateFromPercent("50") } },
      bara,
    ).result;
    expect(med.forlopp[0]?.tillgangarVidAretsSlut).toEqual(utan.forlopp[0]?.tillgangarVidAretsSlut);
  });
});

describe("other ways to put the runs together", () => {
  const val = { aktieandel: rateFromDecimal("1"), ovrigRealAvkastning: rateFromDecimal("0") };
  const ar = Object.keys(data).map(Number);
  const [forsta, sista] = [Math.min(...ar), Math.max(...ar)];
  const som = rateToString;
  const avkastning = (y: number) => som(rateFromDecimal(data[y] ?? "0"));

  it("the circular method starts a run in every year and continues from the first year", () => {
    const paths = historiskaAvkastningar(30, { ...val, metod: "cirkular" });
    expect(paths).toHaveLength(ar.length);
    const sistaStart = paths.find((p) => p.historisktStartAr === sista);
    expect(sistaStart?.perAr.slice(0, 3).map(som)).toEqual([
      avkastning(sista),
      avkastning(forsta),
      avkastning(forsta + 1),
    ]);
    // Until the join it is the same as history.
    const historiska = historiskaAvkastningar(30, val);
    expect(paths[0]?.perAr.map(som)).toEqual(historiska[0]?.perAr.map(som));
  });

  it("the block method gives the same runs for the same start value and others for another", () => {
    const a = historiskaAvkastningar(40, { ...val, metod: "block", fro: 7 });
    const b = historiskaAvkastningar(40, { ...val, metod: "block", fro: 7 });
    const c = historiskaAvkastningar(40, { ...val, metod: "block", fro: 8 });
    expect(a).toHaveLength(ANTAL_BLOCKFORLOPP);
    expect(a.map((p) => p.perAr.map(som))).toEqual(b.map((p) => p.perAr.map(som)));
    expect(a.map((p) => p.perAr.map(som))).not.toEqual(c.map((p) => p.perAr.map(som)));
  });

  it("a block is consecutive years from the data, starting where the run says", () => {
    const paths = historiskaAvkastningar(25, { ...val, metod: "block" });
    for (const p of paths.slice(0, 40)) {
      expect(p.perAr).toHaveLength(25);
      const start = ar.indexOf(p.historisktStartAr);
      const block = Array.from({ length: BLOCKLANGD }, (_, i) =>
        avkastning(ar[(start + i) % ar.length] ?? forsta),
      );
      expect(p.perAr.slice(0, BLOCKLANGD).map(som)).toEqual(block);
    }
  });

  it("draws block starts from all of the data, none far more often than the others", () => {
    // 300 runs of 100 years: 3 000 blocks over 142 possible starts, about 21 each.
    const paths = historiskaAvkastningar(100, { ...val, metod: "block" });
    const starter = new Map<number, number>();
    for (const p of paths) {
      starter.set(p.historisktStartAr, (starter.get(p.historisktStartAr) ?? 0) + 1);
    }
    expect(starter.size).toBeGreaterThan(ar.length * 0.8);
    expect(Math.max(...starter.values())).toBeLessThan(10);
  });

  it("a longer plan keeps the runs of a shorter one and adds years to them", () => {
    const kort = historiskaAvkastningar(50, { ...val, metod: "block" });
    const lang = historiskaAvkastningar(51, { ...val, metod: "block" });
    lang.forEach((p, k) => {
      expect(p.perAr.slice(0, 50).map(som)).toEqual(kort[k]?.perAr.map(som));
    });
  });

  it("a block that starts in the last years of the data continues from the first", () => {
    const paths = historiskaAvkastningar(10, { ...val, metod: "block" });
    const sen = paths.find((p) => p.historisktStartAr > sista - 5);
    if (!sen) throw new Error("no late block among the runs");
    const steg = sista - sen.historisktStartAr + 1;
    expect(sen.perAr.slice(steg, steg + 2).map(som)).toEqual([
      avkastning(forsta),
      avkastning(forsta + 1),
    ]);
  });

  it("works for plans of one year, of exactly a block and of more years than the data", () => {
    for (const langd of [1, 9, 10, 11, 143]) {
      for (const metod of ["cirkular", "block"] as const) {
        const paths = historiskaAvkastningar(langd, { ...val, metod });
        expect(paths.every((p) => p.perAr.length === langd)).toBe(true);
      }
    }
  });

  it("mixes stocks and the rest the same way in every method", () => {
    const blandat = {
      aktieandel: rateFromDecimal("0"),
      ovrigRealAvkastning: rateFromDecimal("0.01"),
    };
    for (const metod of ["historisk", "cirkular", "block"] as const) {
      const paths = historiskaAvkastningar(5, { ...blandat, metod });
      expect(new Set(paths.flatMap((p) => p.perAr.map(som)))).toEqual(new Set(["0.01"]));
    }
  });

  it("refuses a start value that is not a whole number", () => {
    expect(() => historiskaAvkastningar(10, { ...val, metod: "block", fro: -1 })).toThrow(
      RangeError,
    );
  });
});
