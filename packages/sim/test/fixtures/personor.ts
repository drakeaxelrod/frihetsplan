import { kommuner, oreFromSek, rateFromPercent, skattesatserForKommun } from "@frihetsplan/rules";
import type { Hushall } from "../../src/hushall";

// Invented households for checking the projection across ages, incomes and savings. Nobody
// here is real. Amounts are kronor per month unless the name says otherwise.
export interface TestPerson {
  /** Age at the start of the plan. */
  readonly alder: number;
  readonly lon: number;
  readonly sparande: number;
  readonly slutaVid: number;
  readonly isk: number;
  readonly kf?: number;
  readonly af?: { readonly varde: number; readonly kostnad: number };
  readonly sparaI?: "isk" | "kf" | "af";
  /** Allmän pension from this age. */
  readonly allman: { readonly fran: number; readonly perManad: number };
  /** Tjänstepension, lifelong unless `till` is given. */
  readonly tjp?: { readonly fran: number; readonly till?: number; readonly perManad: number };
}

export interface TestHushall {
  readonly namn: string;
  readonly personer: readonly TestPerson[];
  readonly utgifter: number;
  readonly tillAlder: number;
}

const p = (
  alder: number,
  lon: number,
  sparande: number,
  slutaVid: number,
  isk: number,
  allman: number,
  tjp?: TestPerson["tjp"],
  extra: Partial<TestPerson> = {},
): TestPerson => ({
  alder,
  lon,
  sparande,
  slutaVid,
  isk,
  allman: { fran: Math.max(67, slutaVid > 67 ? slutaVid : 67), perManad: allman },
  ...(tjp ? { tjp } : {}),
  ...extra,
});

export const HUSHALL: readonly TestHushall[] = [
  // Young, at the start of working life.
  { namn: "25, låg lön, sparar lite", personer: [p(25, 26000, 1500, 67, 20000, 13500, { fran: 67, perManad: 4500 })], utgifter: 18000, tillAlder: 95 },
  { namn: "27, medellön, sparar 5 000", personer: [p(27, 36000, 5000, 65, 150000, 16500, { fran: 65, perManad: 6500 })], utgifter: 22000, tillAlder: 95 },
  { namn: "30, hög lön, sparar 15 000", personer: [p(30, 60000, 15000, 55, 600000, 20500, { fran: 65, perManad: 14000 })], utgifter: 27000, tillAlder: 95 },
  { namn: "32, mycket hög lön, sparar 30 000", personer: [p(32, 95000, 30000, 50, 1500000, 22000, { fran: 62, till: 82, perManad: 22000 })], utgifter: 35000, tillAlder: 95 },
  { namn: "35, medellön, inget sparande", personer: [p(35, 38000, 0, 67, 0, 17000, { fran: 67, perManad: 6000 })], utgifter: 20000, tillAlder: 90 },
  // Mid career.
  { namn: "40, medellön, sparar 4 000", personer: [p(40, 42000, 4000, 65, 400000, 18000, { fran: 65, perManad: 8000 })], utgifter: 24000, tillAlder: 95 },
  { namn: "42, hög lön, sparar 12 000", personer: [p(42, 68000, 12000, 60, 1800000, 21000, { fran: 62, till: 77, perManad: 18000 })], utgifter: 32000, tillAlder: 95 },
  { namn: "45, låg lön, litet sparande", personer: [p(45, 29000, 1000, 67, 80000, 14500, { fran: 67, perManad: 4000 })], utgifter: 19000, tillAlder: 90 },
  { namn: "45, exemplet på startsidan", personer: [p(45, 48000, 7000, 62, 1400000, 19500, { fran: 62, till: 72, perManad: 13000 })], utgifter: 27000, tillAlder: 95 },
  { namn: "48, hög lön, stort kapital", personer: [p(48, 75000, 15000, 58, 4500000, 21500, { fran: 60, till: 75, perManad: 24000 })], utgifter: 38000, tillAlder: 100 },
  { namn: "50, medellön, kapital på vanligt konto", personer: [p(50, 44000, 5000, 64, 300000, 18500, { fran: 65, perManad: 9000 }, { af: { varde: 900000, kostnad: 400000 } })], utgifter: 25000, tillAlder: 95 },
  { namn: "50, kapitalförsäkring", personer: [p(50, 52000, 8000, 63, 0, 19500, { fran: 65, perManad: 11000 }, { kf: 1600000, sparaI: "kf" })], utgifter: 28000, tillAlder: 95 },
  // Close to pension.
  { namn: "55, medellön, 1,5 mnkr", personer: [p(55, 52000, 6000, 62, 1500000, 21000, { fran: 63, till: 73, perManad: 12000 })], utgifter: 33000, tillAlder: 95 },
  { namn: "55, medellön, sparsam", personer: [p(55, 45000, 8000, 63, 2200000, 19000, { fran: 65, perManad: 9500 })], utgifter: 22000, tillAlder: 95 },
  { namn: "58, låg lön, lite sparat", personer: [p(58, 30000, 2000, 66, 250000, 15000, { fran: 66, perManad: 5000 })], utgifter: 18500, tillAlder: 90 },
  { namn: "60, hög lön, 6 mnkr", personer: [p(60, 80000, 10000, 61, 6000000, 22000, { fran: 62, till: 82, perManad: 25000 })], utgifter: 45000, tillAlder: 100 },
  { namn: "62, slutar nu, 3 mnkr", personer: [p(62, 50000, 0, 62, 3000000, 20000, { fran: 65, perManad: 10000 })], utgifter: 30000, tillAlder: 95 },
  { namn: "64, arbetar till 68", personer: [p(64, 47000, 3000, 68, 700000, 21500, { fran: 68, perManad: 9000 })], utgifter: 24000, tillAlder: 95 },
  // Already retired.
  { namn: "68, pensionär med 1 mnkr", personer: [p(68, 0, 0, 65, 1000000, 17500, { fran: 65, perManad: 6000 })], utgifter: 22000, tillAlder: 95 },
  { namn: "72, pensionär med låg pension", personer: [p(72, 0, 0, 65, 150000, 12500)], utgifter: 13000, tillAlder: 95 },
  { namn: "75, pensionär med gott kapital", personer: [p(75, 0, 0, 65, 4000000, 19000, { fran: 65, perManad: 12000 })], utgifter: 35000, tillAlder: 100 },
  // Extremes.
  { namn: "40, inga pensioner alls, 10 mnkr", personer: [p(40, 0, 0, 40, 10000000, 0)], utgifter: 30000, tillAlder: 95 },
  { namn: "30, minimal lön", personer: [p(30, 18000, 0, 67, 0, 11000)], utgifter: 13000, tillAlder: 90 },
  { namn: "50, mycket hög lön och utgifter", personer: [p(50, 140000, 30000, 60, 8000000, 22500, { fran: 60, till: 80, perManad: 45000 })], utgifter: 80000, tillAlder: 95 },
  // Couples.
  { namn: "par 35 och 33, medellöner", personer: [p(35, 40000, 4000, 63, 300000, 17500, { fran: 65, perManad: 7500 }), p(33, 36000, 3000, 63, 200000, 16500, { fran: 65, perManad: 6500 })], utgifter: 38000, tillAlder: 95 },
  { namn: "par 45 och 47, en hög och en låg lön", personer: [p(45, 72000, 12000, 60, 1500000, 21000, { fran: 62, till: 77, perManad: 17000 }), p(47, 28000, 1000, 62, 200000, 14000, { fran: 65, perManad: 4000 })], utgifter: 42000, tillAlder: 95 },
  { namn: "par 55 och 52, slutar tidigt", personer: [p(55, 52000, 6000, 62, 1800000, 21000, { fran: 63, till: 73, perManad: 12000 }), p(52, 38000, 3000, 60, 600000, 17000, { fran: 65, perManad: 5000 }, { af: { varde: 400000, kostnad: 250000 } })], utgifter: 45000, tillAlder: 95 },
  { namn: "par 60 och 64, en redan pensionär", personer: [p(60, 46000, 4000, 64, 900000, 19000, { fran: 65, perManad: 8000 }), p(64, 0, 0, 63, 500000, 16500, { fran: 65, perManad: 7000 })], utgifter: 36000, tillAlder: 95 },
  { namn: "par 70 och 68, pensionärer", personer: [p(70, 0, 0, 65, 800000, 18000, { fran: 65, perManad: 7000 }), p(68, 0, 0, 65, 400000, 14500, { fran: 65, perManad: 3500 })], utgifter: 34000, tillAlder: 95 },
  { namn: "par 40 och 40, en utan inkomst", personer: [p(40, 65000, 10000, 62, 800000, 20500, { fran: 65, perManad: 13000 }), p(40, 0, 0, 40, 100000, 9000)], utgifter: 40000, tillAlder: 95 },
];

const kr = (perManad: number) => oreFromSek(String(perManad * 12));

/** The household as the engine takes it, living in Stockholm, with a yearly real return in percent. */
export function bygg(h: TestHushall, AR: number, avkastning: string): Hushall {
  const kod = kommuner(AR).find((x) => x.namn === "STOCKHOLM")?.kod ?? "";
  const satser = skattesatserForKommun(AR, kod);
  const fodda = h.personer.map((p) => AR - p.alder);
  return {
    startAr: AR,
    regelAr: AR,
    tillAr: Math.max(...fodda) + h.tillAlder,
    personer: h.personer.map((p) => ({
      fodelsear: AR - p.alder,
      slutaJobbaAlder: p.slutaVid,
      lonPerAr: kr(p.lon),
      sparandePerAr: kr(p.sparande),
      isk: oreFromSek(String(p.isk)),
      ...(p.kf ? { kf: oreFromSek(String(p.kf)) } : {}),
      ...(p.af ? { af: { varde: oreFromSek(String(p.af.varde)), omkostnadsbelopp: oreFromSek(String(p.af.kostnad)) } } : {}),
      ...(p.sparaI ? { sparaI: p.sparaI } : {}),
      pensioner: [
        ...(p.allman.perManad > 0 ? [{ namn: "allman", franAlder: p.allman.fran, beloppPerAr: kr(p.allman.perManad) }] : []),
        ...(p.tjp ? [{ namn: "tjanstepension", franAlder: p.tjp.fran, ...(p.tjp.till ? { tillAlder: p.tjp.till } : {}), beloppPerAr: kr(p.tjp.perManad) }] : []),
      ],
    })),
    utgifterPerAr: kr(h.utgifter),
    realAvkastning: rateFromPercent(avkastning),
    kommunalSkattesats: satser.kommunalSkattesats,
    begravningsavgiftssats: satser.begravningsavgiftssats,
  };
}

