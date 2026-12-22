// Löneväxling or ISK. Official anchors, read 2026-12-15:
// - Pensionsmyndigheten, "Eget pensionssparande": "Mellanskillnaden är cirka 5,8 procent."
//   "Avstår du exempelvis tusen kronor i månaden av lönen, blir därmed inbetalningen till
//   pensionen 1 058 kronor per månad." "Löneväxla aldrig om du har en lön som är lägre än 56 050
//   kronor per månad (2026), före skatt och efter att löneväxlingen är gjord."
//   https://www.pensionsmyndigheten.se/forsta-din-pension/sa-fungerar-pensionen/eget-sparande-till-din-pension
// - Limits follow from the law's multiples and the base amounts.
// The saving phase of two cases was re-derived by hand, independently of this code, by the
// calc-reviewer on 2026-12-15 (exact fractions, its own tax implementation from the law's
// tables); those amounts are pinned below.
import {
  begravningsavgiftssats,
  inkomstskatt,
  ore,
  oreFromSek,
  rateFromDecimal,
  rateFromPercent,
  roundToUnit,
} from "@frihetsplan/rules";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  kostnadsneutralPremie,
  lonevaxling,
  pensionsgrundandeInkomst,
  type LonevaxlingInput,
} from "../src/lonevaxling";

const kr = (s: string) => oreFromSek(s);
const near = (actual: number, expected: string, toleranceKr: number) => {
  expect(Math.abs(actual - kr(expected))).toBeLessThanOrEqual(toleranceKr * 100);
};

const base: LonevaxlingInput = {
  regelAr: 2027,
  lonPerManad: kr("70000"),
  vaxlingPerManad: kr("5000"),
  premiePerManad: kostnadsneutralPremie(2027, kr("5000")),
  alderNu: 50,
  sparaTillAlder: 65,
  uttagFranAlder: 65,
  utbetalningsar: 10,
  ovrigaPensioner: [{ namn: "ovrig", franAlder: 65, beloppPerAr: kr("300000") }],
  realAvkastning: rateFromPercent("3.5"),
  avgiftPension: rateFromPercent("0.2"),
  avgiftIsk: rateFromPercent("0.2"),
  statslanerantaForAvkastningsskatt: rateFromPercent("2.36"),
  annatIskSparande: kr("500000"),
  kommunalSkattesats: rateFromPercent("32"),
  begravningsavgiftssats: begravningsavgiftssats(2027),
};

describe("kostnadsneutralPremie", () => {
  it("1 000 kronor of salary is about 1 058 kronor of premium (Pensionsmyndigheten)", () => {
    // 1 000 x 1,3142 / 1,2426 = 1 057,62
    const premie = kostnadsneutralPremie(2027, kr("1000"));
    expect(premie).toBe(kr("1057.62"));
    expect(roundToUnit(premie, ore(100), "halfAwayFromZero")).toBe(kr("1058"));
    expect(kostnadsneutralPremie(2026, kr("1000"))).toBe(kr("1057.62"));
  });
});

describe("the saving phase, against the independent hand derivation", () => {
  it("70 000 exchanging 5 000 from 50 to 65", () => {
    const r = lonevaxling(base).result;
    expect(r.nettolonMinskningPerAr).toBe(kr("28625"));
    expect(r.premiePerAr).toBe(kr("63457.20"));
    near(r.pension.kapitalVidUttag, "1175574.36", 1);
    near(r.isk.kapitalVidUttag, "498529.04", 5);
    expect(r.forloradPensionsrattPerAr).toBe(0);
    expect(r.allmanPensionPaverkas).toBe(false);
  });

  it("60 000 exchanging 5 000: costs more now and loses state pension rights", () => {
    const r = lonevaxling({ ...base, lonPerManad: kr("60000") }).result;
    expect(r.nettolonMinskningPerAr).toBe(kr("32184"));
    near(r.isk.kapitalVidUttag, "560512.09", 5);
    // Pensionsgrundande inkomst falls from 649 500 (the cap) to 613 800. Each pensionsrätt is
    // rounded down to whole kronor: (103 920 + 16 237) - (98 208 + 15 345) = 6 604.
    expect(r.forloradPensionsrattPerAr).toBe(kr("6604"));
    expect(r.allmanPensionPaverkas).toBe(true);
  });
});

describe("the payout phase", () => {
  const { result, trace } = lonevaxling(base);

  it("pays a level amount each year, and the difference is pension minus ISK", () => {
    expect(new Set(result.pension.utbetaltPerAr).size).toBe(1);
    expect(result.pension.utbetaltPerAr).toHaveLength(10);
    expect(result.skillnadForeAllmanPension).toBe(
      result.pension.summaEfterSkatt - result.isk.summaEfterSkatt,
    );
  });

  it("taxes each pension payout on top of the other pension, at the age that year", () => {
    const efter = (alder: number, pension: number) =>
      inkomstskatt(2027, {
        fodelsear: 2027 - alder,
        arbetsinkomst: ore(0),
        pensionsinkomst: ore(pension),
        kommunalSkattesats: base.kommunalSkattesats,
        begravningsavgiftssats: base.begravningsavgiftssats,
      }).result.efterSkatt;
    const belopp = result.pension.utbetaltPerAr[0] ?? 0;
    for (const [i, alder] of [65, 67, 68, 74].map((a) => [a - 65, a] as const)) {
      expect(result.pension.efterSkattPerAr[i], String(alder)).toBe(
        efter(alder, kr("300000") + belopp) - efter(alder, kr("300000")),
      );
    }
    // The higher grundavdrag arrives the year the person reaches 68 under the 2027 rules.
    expect(result.pension.efterSkattPerAr[3]).not.toBe(result.pension.efterSkattPerAr[2]);
  });

  it("the ISK is not taxed on the way out, and its payouts never exceed what is there", () => {
    expect(result.isk.summaSkattVidUttag).toBe(0);
    expect(result.isk.summaEfterSkatt).toBe(result.isk.summaUtbetalt);
  });

  it("other pension that starts later lowers the tax on an early payout", () => {
    const tidigt = { ...base, sparaTillAlder: 60, uttagFranAlder: 60, utbetalningsar: 5 };
    const medPension = lonevaxling({
      ...tidigt,
      ovrigaPensioner: [{ namn: "ovrig", franAlder: 60, beloppPerAr: kr("300000") }],
    }).result;
    const pensionSenare = lonevaxling({
      ...tidigt,
      ovrigaPensioner: [{ namn: "allman", franAlder: 67, beloppPerAr: kr("300000") }],
    }).result;
    expect(pensionSenare.pension.summaEfterSkatt).toBeGreaterThan(
      medPension.pension.summaEfterSkatt,
    );
    expect(pensionSenare.pension.summaUtbetalt).toBe(medPension.pension.summaUtbetalt);
  });

  it("allows years between the last saving year and the first payout", () => {
    const r = lonevaxling({ ...base, sparaTillAlder: 60, uttagFranAlder: 65 }).result;
    const direkt = lonevaxling({ ...base, sparaTillAlder: 60, uttagFranAlder: 60 }).result;
    expect(r.pension.kapitalVidUttag).toBeGreaterThan(direkt.pension.kapitalVidUttag);
  });

  it("the trace names the rules year and what is left out", () => {
    const last = trace.at(-1);
    expect(last?.inputs["regler"]).toBe("income year 2027, held constant");
    expect(String(last?.inputs["inte_med"])).toMatch(/lost state pension/);
  });
});

describe("growth", () => {
  it("pension capital grows by return minus fee minus avkastningsskatt on the whole capital", () => {
    // Two saving years: one year's premium P, then P x (1 + 0,035 - 0,002 - 0,15 x 0,0236) + P.
    const r = lonevaxling({ ...base, alderNu: 60, sparaTillAlder: 62, uttagFranAlder: 62 }).result;
    const P = r.premiePerAr;
    expect(
      Math.abs(r.pension.kapitalVidUttag - (P * (1 + 0.035 - 0.002 - 0.15 * 0.0236) + P)),
    ).toBeLessThan(2);
  });

  it("uses the floor of 0,5 % when the assumed statslåneränta is lower", () => {
    const low = lonevaxling({ ...base, statslanerantaForAvkastningsskatt: rateFromPercent("0.1") });
    const atFloor = lonevaxling({
      ...base,
      statslanerantaForAvkastningsskatt: rateFromPercent("0.5"),
    });
    expect(low.result.pension.kapitalVidUttag).toBe(atFloor.result.pension.kapitalVidUttag);
  });

  it("other ISK savings above the grundnivå make the ISK way pay tax every year", () => {
    const utan = lonevaxling({ ...base, annatIskSparande: ore(0) }).result;
    const med = lonevaxling({ ...base, annatIskSparande: kr("2000000") }).result;
    expect(med.isk.kapitalVidUttag).toBeLessThan(utan.isk.kapitalVidUttag);
    expect(med.pension.kapitalVidUttag).toBe(utan.pension.kapitalVidUttag);
  });
});

describe("state pension and sickness benefit", () => {
  const run2026 = (lonEfter: string) =>
    lonevaxling({
      ...base,
      regelAr: 2026,
      lonPerManad: ore(kr(lonEfter) + kr("3000")),
      vaxlingPerManad: kr("3000"),
      premiePerManad: kostnadsneutralPremie(2026, kr("3000")),
      begravningsavgiftssats: begravningsavgiftssats(2026),
    }).result;

  it("Pensionsmyndigheten's 56 050 kronor a month (2026) is where rights start to be lost", () => {
    // 672 600 a year minus the avgift of 47 100 is 625 500, exactly 7,5 inkomstbasbelopp.
    expect(pensionsgrundandeInkomst(2026, kr("672600"))).toBe(kr("625500"));
    expect(run2026("56050").allmanPensionPaverkas).toBe(false);
    expect(run2026("56050").forloradPensionsrattPerAr).toBe(0);
    expect(run2026("56049").allmanPensionPaverkas).toBe(true);
  });

  it("2027: 58 200 a month after the exchange keeps full rights, 58 100 does not", () => {
    const after = (lon: string) =>
      lonevaxling({ ...base, lonPerManad: ore(kr(lon) + kr("5000")) }).result;
    expect(after("58200").allmanPensionPaverkas).toBe(false);
    expect(after("58100").allmanPensionPaverkas).toBe(true);
  });

  it("the sickness benefit base is affected below 10 prisbasbelopp a year (596 000 in 2027)", () => {
    const after = (lon: string) =>
      lonevaxling({ ...base, lonPerManad: ore(kr(lon) + kr("5000")) }).result.sjukpenningPaverkas;
    expect(after("49666.67")).toBe(false);
    expect(after("49666.66")).toBe(true);
  });
});

describe("what is refused", () => {
  it("impossible input", () => {
    expect(() => lonevaxling({ ...base, vaxlingPerManad: ore(0) })).toThrow();
    expect(() => lonevaxling({ ...base, sparaTillAlder: 50 })).toThrow();
    expect(() => lonevaxling({ ...base, uttagFranAlder: 60 })).toThrow();
    expect(() => lonevaxling({ ...base, premiePerManad: ore(-1) })).toThrow();
    expect(() => lonevaxling({ ...base, avgiftIsk: rateFromDecimal("-0.01") })).toThrow();
  });

  it("payouts that tax law does not allow", () => {
    expect(() => lonevaxling({ ...base, sparaTillAlder: 54, uttagFranAlder: 54 })).toThrow(
      /for_tidigt/,
    );
    expect(() => lonevaxling({ ...base, utbetalningsar: 4 })).toThrow(/for_kort_tid/);
    // Three years is allowed when the payout ends at 65.
    expect(() =>
      lonevaxling({ ...base, sparaTillAlder: 62, uttagFranAlder: 62, utbetalningsar: 3 }),
    ).not.toThrow();
  });

  it("saving in years when the employer no longer pays full arbetsgivaravgifter", () => {
    // Reached 67 at the start of the year means the year the person reaches 68.
    expect(() => lonevaxling({ ...base, sparaTillAlder: 69, uttagFranAlder: 69 })).toThrow(
      /not computed/,
    );
    expect(() => lonevaxling({ ...base, sparaTillAlder: 68, uttagFranAlder: 68 })).not.toThrow();
  });
});

describe("properties", () => {
  it("a higher premium never makes the pension way worse, and does not touch the ISK way", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 20 }), fc.integer({ min: 0, max: 20 }), (a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        const run = (pct: number) =>
          lonevaxling({ ...base, premiePerManad: ore(5000_00 + pct * 5000) }).result;
        const low = run(lo);
        const high = run(hi);
        return (
          high.pension.summaEfterSkatt >= low.pension.summaEfterSkatt &&
          high.isk.summaEfterSkatt === low.isk.summaEfterSkatt
        );
      }),
      { numRuns: 20 },
    );
  });

  it("amounts are never negative, and nothing is paid out that is not there", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 30_000, max: 120_000 }),
        fc.integer({ min: 500, max: 10_000 }),
        fc.integer({ min: 5, max: 20 }),
        fc.integer({ min: -2, max: 7 }),
        fc.integer({ min: 0, max: 3_000_000 }),
        (lon, vaxling, ar, pct, annat) => {
          const r = lonevaxling({
            ...base,
            lonPerManad: ore(lon * 100),
            vaxlingPerManad: ore(vaxling * 100),
            premiePerManad: kostnadsneutralPremie(2027, ore(vaxling * 100)),
            utbetalningsar: ar,
            realAvkastning: rateFromPercent(String(pct)),
            annatIskSparande: ore(annat * 100),
          }).result;
          return (
            r.nettolonMinskningPerAr > 0 &&
            r.pension.efterSkattPerAr.every((x) => x >= 0) &&
            r.isk.utbetaltPerAr.every((x) => x >= 0) &&
            r.pension.summaSkattVidUttag >= 0 &&
            r.pension.summaSkattVidUttag <= r.pension.summaUtbetalt &&
            r.forloradPensionsrattPerAr >= 0
          );
        },
      ),
      { numRuns: 30 },
    );
  });
});
