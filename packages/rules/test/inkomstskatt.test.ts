// Income tax for income year 2026, tested against Skatteverket's own published values.
//
// - Grundavdrag: Skatteverket's open data, datasets "Grundavdrag för personer under 66 år" and
//   "Grundavdrag för personer 66 år och äldre", year 2026 (CC0), fetched 2026-12-14 from
//   https://skatteverket.entryscape.net/rowstore/dataset/ebbd8d70-9b9c-4327-b2ce-a371ee66744c
//   and .../43902bf8-cb34-4288-ab95-2080f8a878dc. Saved in test/fixtures as
//   [income from, income to or null, grundavdrag or null where it equals the income].
// - Tax table: Skatteverket's open data, "Skattetabeller för månadslön", year 2026, table 32,
//   the kronor rows (CC0), fetched 2026-12-14 from
//   https://skatteverket.entryscape.net/rowstore/dataset/88320397-5c32-4c16-ae79-d36d95b17b95
//   Saved as [income from, income to, kolumn 1 ... kolumn 6].
// - Worked examples: Skatteverket, "Teknisk beskrivning" SKV 433, 2026, utgåva 36,
//   https://www.skatteverket.se/download/18.1522bf3f19aea8075ba55c/1766385913260/teknisk-beskrivning-skv-433-2026-utgava-36.pdf
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  allmanPensionsavgift,
  begravningsavgiftssats,
  grundavdrag,
  harFylltVidAretsIngang,
  inkomstskatt,
  jobbskatteavdragBeraknat,
  skattereduktionForvarvsinkomstBeraknad,
} from "../src/inkomstskatt";
import { ore, oreFromSek, rateFromPercent, rateToString, type Ore } from "../src/money";
import { figuresUsed } from "../src/trace";
import over66 from "./fixtures/grundavdrag-2026-66-och-aldre.json" with { type: "json" };
import under66 from "./fixtures/grundavdrag-2026-under-66.json" with { type: "json" };
import tabell32 from "./fixtures/skattetabell-2026-tabell-32.json" with { type: "json" };
import tabell32For2027 from "./fixtures/skattetabell-2027-tabell-32.json" with { type: "json" };

const kr = (n: number): Ore => ore(n * 100);
const sek = (s: string): Ore => oreFromSek(s);

describe("age at the start of the year", () => {
  it("born 1959 has reached 66 at the start of 2026; born 1960 has not", () => {
    expect(harFylltVidAretsIngang(2026, 1959, 66)).toBe(true);
    expect(harFylltVidAretsIngang(2026, 1960, 66)).toBe(false);
  });
});

describe("grundavdrag 2026", () => {
  it("SKV 433 examples, under 66", () => {
    expect(grundavdrag(2026, kr(120_000), false)).toBe(kr(37_400));
    expect(grundavdrag(2026, kr(324_000), false)).toBe(kr(31_600));
  });

  it("SKV 433 examples, 66 and older", () => {
    expect(grundavdrag(2026, kr(200_000), true)).toBe(kr(110_900));
    expect(grundavdrag(2026, kr(90_000), true)).toBe(kr(72_000));
    expect(grundavdrag(2026, kr(390_000), true)).toBe(kr(157_900));
  });

  it('"Belopp och procent 2026": lowest and highest amounts', () => {
    expect(grundavdrag(2026, kr(40_000), false)).toBe(kr(25_100));
    expect(grundavdrag(2026, kr(170_000), false)).toBe(kr(45_600));
    expect(grundavdrag(2026, kr(1_000_000), false)).toBe(kr(17_400));
    expect(grundavdrag(2026, kr(500_000), true)).toBe(kr(179_100));
    expect(grundavdrag(2026, kr(1_000_000), true)).toBe(kr(117_500));
  });

  // Every row of Skatteverket's tables, at both ends of each income interval.
  const checkTable = (rows: (number | null)[][], forhojt: boolean): number => {
    let checked = 0;
    for (const [from, to, avdrag] of rows) {
      if (from === null || from === undefined) throw new Error("bad fixture row");
      const incomes = [from, to ?? from + 500_000].map((v) => Math.floor(v / 100) * 100);
      for (const income of incomes) {
        expect(grundavdrag(2026, kr(income), forhojt), `income ${String(income)}`).toBe(
          kr(avdrag ?? income),
        );
        checked += 1;
      }
    }
    return checked;
  };

  it("matches every row of Skatteverket's table for people under 66", () => {
    expect(checkTable(under66, false)).toBe(978);
  });

  it("matches every row of Skatteverket's table for people 66 and older", () => {
    expect(checkTable(over66, true)).toBe(3500);
  });
});

describe("parts of the calculation, SKV 433 examples (table 34: municipal rate 32,84 %)", () => {
  const KI = rateFromPercent("32.84");

  it("jobbskatteavdrag under 66: arbetsinkomst 90 000 gives 11 976", () => {
    expect(jobbskatteavdragBeraknat(2026, kr(90_000), kr(31_400), KI, false)).toBe(kr(11_976));
  });

  it("jobbskatteavdrag under 66: arbetsinkomst 240 000 gives 26 083", () => {
    expect(jobbskatteavdragBeraknat(2026, kr(240_000), kr(40_000), KI, false)).toBe(kr(26_083));
  });

  it("allmän pensionsavgift: 181 200 gives 12 684, rounded to 12 700; highest 47 100", () => {
    expect(allmanPensionsavgift(2026, kr(181_200))).toBe(kr(12_700));
    expect(allmanPensionsavgift(2026, kr(2_000_000))).toBe(kr(47_100));
  });

  it("allmän pensionsavgift: none below 25 042 kronor", () => {
    expect(allmanPensionsavgift(2026, kr(25_000))).toBe(0);
    expect(allmanPensionsavgift(2026, kr(25_100))).toBe(kr(1_800));
  });

  it("skattereduktion för förvärvsinkomst: 200 000 gives 1 200, 400 000 gives 1 500", () => {
    expect(skattereduktionForvarvsinkomstBeraknad(2026, kr(200_000))).toBe(kr(1_200));
    expect(skattereduktionForvarvsinkomstBeraknad(2026, kr(400_000))).toBe(kr(1_500));
    expect(skattereduktionForvarvsinkomstBeraknad(2026, kr(40_000))).toBe(0);
  });

  // In the tax tables begravningsavgift and avgift till trossamfund count as 1,16 percentage
  // points together.
  const table34 = (arbetsinkomst: number) =>
    inkomstskatt(2026, {
      fodelsear: 1980,
      arbetsinkomst: kr(arbetsinkomst),
      pensionsinkomst: ore(0),
      kommunalSkattesats: KI,
      begravningsavgiftssats: rateFromPercent("1.16"),
    }).result;

  it("årsinkomst 55 000: the jobbskatteavdrag is limited by the kommunal tax left", () => {
    const r = table34(55_000);
    expect(r.grundavdrag).toBe(kr(25_100));
    expect(r.beskattningsbarForvarvsinkomst).toBe(kr(29_900));
    expect(r.kommunalInkomstskatt).toBe(kr(9_819));
    expect(r.allmanPensionsavgift).toBe(kr(3_800));
    expect(r.skattereduktionPensionsavgift).toBe(kr(3_800));
    expect(jobbskatteavdragBeraknat(2026, kr(55_000), kr(25_100), KI, false)).toBe(kr(9_592));
    expect(r.jobbskatteavdrag).toBe(kr(6_019));
    expect(r.begravningsavgift).toBe(kr(346));
    expect(r.publicServiceAvgift).toBe(kr(299));
    expect(r.skatt).toBe(kr(4_445));
  });

  it("årsinkomst 28 000: the pensionsavgift reduction is limited by the tax", () => {
    const r = table34(28_000);
    expect(r.beskattningsbarForvarvsinkomst).toBe(kr(2_900));
    expect(r.kommunalInkomstskatt).toBe(kr(952));
    expect(r.allmanPensionsavgift).toBe(kr(2_000));
    expect(r.skattereduktionPensionsavgift).toBe(kr(952));
    expect(r.jobbskatteavdrag).toBe(0);
    expect(r.publicServiceAvgift).toBe(kr(29));
    expect(r.begravningsavgift).toBe(kr(33));
    expect(r.skatt).toBe(kr(2_062));
  });
});

// Tax table 32: municipal rate 30,84 % plus 1,16 % for begravningsavgift and trossamfund. The
// table takes the top of each monthly interval times twelve, rounded down to hundreds, and
// shows the yearly tax divided by twelve with the remainder dropped (SKV 433 for 2026,
// section 2; the division is not stated there but holds for every cell).
const monthlyTableTax = (
  year: number,
  to: number,
  fodelsear: number,
  kind: "lon" | "pension",
): number => {
  const ar = kr(Math.floor((to * 12) / 100) * 100);
  const r = inkomstskatt(year, {
    fodelsear,
    arbetsinkomst: kind === "lon" ? ar : ore(0),
    pensionsinkomst: kind === "pension" ? ar : ore(0),
    kommunalSkattesats: rateFromPercent("30.84"),
    begravningsavgiftssats: rateFromPercent("1.16"),
  }).result;
  return Math.floor(r.skatt / 100 / 12);
};

const tableColumns: [string, number, number, "lon" | "pension"][] = [
  ["kolumn 1: wages, below the age limits", 2, 1980, "lon"],
  ["kolumn 2: pension, above the age limits", 3, 1950, "pension"],
  ["kolumn 3: wages, above the age limits", 4, 1950, "lon"],
  ["kolumn 6: pension, below the age limits", 7, 1980, "pension"],
];

describe("Skatteverket's tax table 32 for 2026, every kronor row", () => {
  for (const [name, index, fodelsear, kind] of tableColumns) {
    it(name, () => {
      expect(tabell32).toHaveLength(481);
      for (const row of tabell32) {
        const to = row[1];
        if (to === undefined) throw new Error("bad fixture row");
        expect(monthlyTableTax(2026, to, fodelsear, kind), `income to ${String(to)}`).toBe(
          row[index],
        );
      }
    });
  }
});

// The 2027 table was fetched from the same open data set on 2026-12-14 (år=2027, tabellnr=32).
// Skatteverket had not published the technical description for 2027, so the method and the
// 1,16 percentage points are the 2026 ones; that they reproduce every cell is the evidence
// that they still hold. The people tested are clearly below or above both age limits. Those
// born 1960, for whom the two limits differ in 2027, are not covered by these columns.
describe("Skatteverket's tax table 32 for 2027, every kronor row", () => {
  for (const [name, index, fodelsear, kind] of tableColumns) {
    it(name, () => {
      expect(tabell32For2027).toHaveLength(480);
      for (const row of tabell32For2027) {
        const to = row[1];
        if (to === undefined) throw new Error("bad fixture row");
        expect(monthlyTableTax(2027, to, fodelsear, kind), `income to ${String(to)}`).toBe(
          row[index],
        );
      }
    });
  }
});

describe("income year 2027", () => {
  const base = {
    arbetsinkomst: ore(0),
    pensionsinkomst: ore(0),
    kommunalSkattesats: rateFromPercent("30.84"),
    begravningsavgiftssats: begravningsavgiftssats(2027),
  };

  it("the higher grundavdrag needs 67 at the start of the year: born 1959 yes, born 1960 no", () => {
    // Skatteverket, "Grundavdrag": "du som är född 1960 eller senare får det förhöjda
    // grundavdraget från det år du fyller 68 år".
    const avdrag = (fodelsear: number) =>
      inkomstskatt(2027, { ...base, fodelsear, pensionsinkomst: kr(300_000) }).result.grundavdrag;
    expect(avdrag(1959)).toBeGreaterThan(avdrag(1960));
    expect(avdrag(1960)).toBe(avdrag(1980));
  });

  it("born 1960 and working in 2027: senior jobbskatteavdrag under the law as it reads now", () => {
    // 67 kap. 8 § still says 66. A proposal to raise the age was pending on 2026-12-14; if it
    // is enacted this test and jobbskatteavdrag.senior.alder change together.
    const r = inkomstskatt(2027, { ...base, fodelsear: 1960, arbetsinkomst: kr(400_000) });
    const step = r.trace.find((s) => s.kind === "inkomstskatt.jobbskatteavdrag");
    expect(step?.inputs["senior"]).toBe(true);
  });

  it("begravningsavgift rates from Skatteverket's open data for 2027", () => {
    expect(rateToString(begravningsavgiftssats(2027))).toBe("0.00293");
    expect(rateToString(begravningsavgiftssats(2027, "stockholm"))).toBe("0.0008");
    expect(rateToString(begravningsavgiftssats(2027, "tranas"))).toBe("0.00285");
  });
});

describe("inkomstskatt", () => {
  const person = {
    fodelsear: 1980,
    arbetsinkomst: sek("600000"),
    pensionsinkomst: ore(0),
    kommunalSkattesats: rateFromPercent("30.84"),
    begravningsavgiftssats: begravningsavgiftssats(2026),
  };

  it("reads the begravningsavgift rate from the data", () => {
    // "Begravningsavgiften är 0,292 procent." Stockholm 0,07, Tranås 0,285.
    expect(rateToString(begravningsavgiftssats(2026))).toBe("0.00292");
    expect(rateToString(begravningsavgiftssats(2026, "stockholm"))).toBe("0.0007");
    expect(() => begravningsavgiftssats(2026, "lund")).toThrow();
  });

  it("statlig inkomstskatt starts at the brytpunkt Skatteverket states for 2026", () => {
    // "Brytpunkten är 660 400 kronor för dig som inte fyllt 66 år vid inkomstårets ingång."
    // "Brytpunkten är 760 500 kronor för dig som fyllt 66 år vid inkomstårets ingång."
    // Tax is computed only when at least 200 kronor exceed the skiktgräns.
    const statlig = (inkomst: number, fodelsear: number) =>
      inkomstskatt(2026, { ...person, fodelsear, arbetsinkomst: kr(inkomst) }).result
        .statligInkomstskatt;
    expect(statlig(660_400, 1980)).toBe(0);
    expect(statlig(660_600, 1980)).toBe(kr(40));
    expect(statlig(760_500, 1950)).toBe(0);
    expect(statlig(760_700, 1950)).toBe(kr(40));
  });

  it("adds a kyrkoavgift when a rate is given", () => {
    const utan = inkomstskatt(2026, person).result;
    const med = inkomstskatt(2026, { ...person, kyrkoavgiftssats: rateFromPercent("1") }).result;
    expect(med.kyrkoavgift).toBe(kr(5_826));
    expect(med.skatt - utan.skatt).toBe(kr(5_826));
  });

  it("carries a trace that names the figures used", () => {
    const used = figuresUsed(inkomstskatt(2026, person).trace);
    expect(used).toContain("inkomstskatt.skiktgrans");
    expect(used).toContain("jobbskatteavdrag.procent");
    expect(used).not.toContain("grundavdrag.forhojt.procent");
  });

  it("wages and pension in the same year (derived by hand from the law by the reviewer)", () => {
    const r = inkomstskatt(2026, {
      ...person,
      fodelsear: 1962,
      arbetsinkomst: kr(200_000),
      pensionsinkomst: kr(150_000),
    }).result;
    expect(r.grundavdrag).toBe(kr(29_000));
    expect(r.beskattningsbarForvarvsinkomst).toBe(kr(321_000));
    expect(r.kommunalInkomstskatt).toBe(kr(98_996));
    expect(r.allmanPensionsavgift).toBe(kr(14_000));
    expect(r.skattereduktionPensionsavgift).toBe(kr(14_000));
    // (107 329,60 + 25,1 % x 8 192 - 29 000) x 30,84 %
    expect(r.jobbskatteavdrag).toBe(kr(24_790));
    expect(r.skattereduktionForvarvsinkomst).toBe(kr(1_500));
    expect(r.begravningsavgift).toBe(kr(937));
    expect(r.publicServiceAvgift).toBe(kr(1_184));
    expect(r.skatt).toBe(kr(74_827));
  });

  it("born 1959 gets the higher grundavdrag in 2026, born 1960 does not", () => {
    const pension = (fodelsear: number) =>
      inkomstskatt(2026, {
        ...person,
        fodelsear,
        arbetsinkomst: ore(0),
        pensionsinkomst: kr(300_000),
      }).result.grundavdrag;
    // Skatteverket's table for 66 and older gives 136 500 at an income of 300 000 kronor.
    expect(pension(1959)).toBe(kr(136_500));
    expect(pension(1960)).toBe(kr(34_000));
  });

  it("senior jobbskatteavdrag at the limit of 1,75 prisbasbelopp (103 600 kronor)", () => {
    // "överstiger inte 1,75 prisbasbelopp": 22 % of 103 600. Above: 0,2635 PBB + 7 %.
    const KI = person.kommunalSkattesats;
    expect(jobbskatteavdragBeraknat(2026, kr(103_600), ore(0), KI, true)).toBe(kr(22_792));
    expect(jobbskatteavdragBeraknat(2026, kr(103_700), ore(0), KI, true)).toBe(kr(22_858));
  });

  it("zero income gives zero everywhere", () => {
    const r = inkomstskatt(2026, { ...person, arbetsinkomst: ore(0) }).result;
    expect(r.skatt).toBe(0);
    expect(r.grundavdrag).toBe(0);
  });

  it("uses the begravningsavgift rate it is given (Tranås)", () => {
    const r = inkomstskatt(2026, {
      ...person,
      begravningsavgiftssats: begravningsavgiftssats(2026, "tranas"),
    }).result;
    // Beskattningsbar 582 600 x 0,285 % = 1 660,41
    expect(r.begravningsavgift).toBe(kr(1_660));
  });

  it("people born 1937 or earlier pay no allmän pensionsavgift", () => {
    const r = inkomstskatt(2026, { ...person, fodelsear: 1937, arbetsinkomst: kr(100_000) });
    expect(r.result.allmanPensionsavgift).toBe(0);
    expect(r.result.skattereduktionPensionsavgift).toBe(0);
    const born1938 = inkomstskatt(2026, { ...person, fodelsear: 1938, arbetsinkomst: kr(100_000) });
    expect(born1938.result.allmanPensionsavgift).toBe(kr(7_000));
  });

  it("people who have not reached 18 at the start of the year pay no public service-avgift", () => {
    const avgift = (fodelsear: number) =>
      inkomstskatt(2026, { ...person, fodelsear, arbetsinkomst: kr(200_000) }).result
        .publicServiceAvgift;
    expect(avgift(2008)).toBe(0);
    expect(avgift(2007)).toBe(kr(1_184));
  });

  it("pins the unverified reading of the lowest income for pensionsavgift", () => {
    // 25 050 kronor is rounded down to 25 000, which is below 42,3 % of prisbasbeloppet.
    expect(allmanPensionsavgift(2026, sek("25050"))).toBe(0);
  });

  it("the trace shows the parts of the grundavdrag and the tax left before each reduction", () => {
    const r = inkomstskatt(2026, {
      fodelsear: 1980,
      arbetsinkomst: kr(55_000),
      pensionsinkomst: ore(0),
      kommunalSkattesats: rateFromPercent("32.84"),
      begravningsavgiftssats: rateFromPercent("1.16"),
    });
    const find = (kind: string) => r.trace.find((s) => s.kind === kind)?.inputs;
    expect(find("inkomstskatt.grundavdrag")?.["ordinarie_kronor"]).toBe("25041.60");
    expect(find("inkomstskatt.jobbskatteavdrag")?.["kommunal_skatt_kvar_fore"]).toBe(kr(6_019));
    expect(find("inkomstskatt.jobbskatteavdrag")?.["beraknat"]).toBe(kr(9_592));
  });

  it("has no data for years that are not entered, and says so", () => {
    expect(() => inkomstskatt(2028, person)).toThrow(/No rules data/);
  });

  it("rejects negative income", () => {
    expect(() => inkomstskatt(2026, { ...person, arbetsinkomst: ore(-100) })).toThrow();
  });
});

describe("properties", () => {
  const income = fc.integer({ min: 0, max: 3_000_000 }).map(kr);
  const fodelsear = fc.constantFrom(1950, 1980);
  const rate = fc.integer({ min: 2800, max: 3600 }).map((n) => rateFromPercent(String(n / 100)));
  const run = (lon: Ore, pension: Ore, born: number, KI: ReturnType<typeof rateFromPercent>) =>
    inkomstskatt(2026, {
      fodelsear: born,
      arbetsinkomst: lon,
      pensionsinkomst: pension,
      kommunalSkattesats: KI,
      begravningsavgiftssats: begravningsavgiftssats(2026),
    }).result;

  it("tax is never negative and never more than the income", () => {
    fc.assert(
      fc.property(income, income, fodelsear, rate, (lon, pension, born, KI) => {
        const r = run(lon, pension, born, KI);
        return r.skatt >= 0 && r.efterSkatt >= 0;
      }),
    );
  });

  it("the parts add up to the total", () => {
    fc.assert(
      fc.property(income, income, fodelsear, rate, (lon, pension, born, KI) => {
        const r = run(lon, pension, born, KI);
        const plus =
          r.kommunalInkomstskatt +
          r.statligInkomstskatt +
          r.allmanPensionsavgift +
          r.begravningsavgift +
          r.kyrkoavgift +
          r.publicServiceAvgift;
        const minus =
          r.skattereduktionPensionsavgift + r.jobbskatteavdrag + r.skattereduktionForvarvsinkomst;
        return plus - minus === r.skatt;
      }),
    );
  });
});
