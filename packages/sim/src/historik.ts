/**
 * The plan run through history: once for every stretch of past years that is as long as the
 * plan, with the savings following the real return of Swedish stocks in those years. It
 * answers "what if the markets do what they did from 1929, or from 1970".
 *
 * Assumptions, repeated in the trace:
 * - A share of the savings (`aktieandel`) gets each year's historical real return on Swedish
 *   stocks. The rest gets `ovrigRealAvkastning` every year. The mix is the same every year
 *   (rebalanced yearly) and the same in every account.
 * - With the method "historisk", only stretches that fit wholly inside the data are used, so
 *   every run is a sequence that happened. A long plan therefore has fewer runs, and they
 *   overlap: they are not independent draws and the share that holds is not a probability.
 * - "cirkular" lets every year in the data start a run and continues from the first year of
 *   the data when the last is reached. Every year then counts equally often, but a run that
 *   passes the join is a sequence that never happened.
 * - "block" builds each run from blocks of `BLOCKLANGD` consecutive years drawn at random
 *   from the data (wrapping at the end), `ANTAL_BLOCKFORLOPP` runs in all. Years keep their
 *   neighbours inside a block, so a crash keeps its recovery, but the order of the blocks is
 *   invented, and a block that starts in the last years of the data continues from the
 *   first. Each run has its own generator, started from `fro` and the run's number, so the
 *   same plan always gives the same runs and a longer plan only adds years to them. The share
 *   that holds says how the plan does when Swedish history is reshuffled in this way. It is
 *   not the probability of anything, and with other draws it would be a few percentage
 *   points higher or lower.
 * - Tax rules, amounts and everything else are as in the plan (today's money, the rules of
 *   `regelAr`). A `borsfall` in the plan is left out: history has its own falls.
 * - The past does not say what the future will be, and the data is for one country.
 */
import {
  addRates,
  multiplyRates,
  rateFromDecimal,
  rateToString,
  subtractRates,
  type Ore,
  type Rate,
  type Traced,
} from "@frihetsplan/rules";
import { AKTIEAVKASTNING_SVERIGE } from "../data/aktieavkastning";
import { projiceraHushall, type Hushall } from "./hushall";

const ONE = rateFromDecimal("1");

export type Historikmetod = "historisk" | "cirkular" | "block";

/** Model choices for the method "block". They are ours, not figures from a source. */
export const BLOCKLANGD = 10;
export const ANTAL_BLOCKFORLOPP = 300;

/**
 * A small deterministic generator of whole numbers (mulberry32). Not for secrets: it only has
 * to give the same sequence for the same start value, in every browser.
 */
function slump(fro: number): () => number {
  let a = fro >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}

export interface Historikval {
  /** The share of the savings that follows the stock market, between 0 and 1. */
  readonly aktieandel: Rate;
  /** Yearly real return on the rest, before the fee. */
  readonly ovrigRealAvkastning: Rate;
  /** How the runs are put together. Default: "historisk". */
  readonly metod?: Historikmetod;
  /** Start value for the random draws of the method "block". Default: 1. */
  readonly fro?: number;
}

export interface Forlopp {
  /** The historical year whose return is used for the plan's first year. */
  readonly historisktStartAr: number;
  readonly haller: boolean;
  /** The plan year of the first underskott, if any. */
  readonly forstaUnderskottAr: number | null;
  /** The household's savings at the end of each plan year. */
  readonly tillgangarVidAretsSlut: readonly Ore[];
}

export interface Historik {
  readonly metod: Historikmetod;
  readonly forlopp: readonly Forlopp[];
  readonly antal: number;
  readonly antalSomHaller: number;
  /** The first and last historical year in the data. */
  readonly dataFranAr: number;
  readonly dataTillAr: number;
  /**
   * For each plan year, the savings at the end of the year in the run at the 10th percentile,
   * the median and the 90th percentile (nearest rank among the runs).
   */
  readonly percentiler: readonly { readonly p10: Ore; readonly median: Ore; readonly p90: Ore }[];
}

/** The return paths: one per historical start year, each as long as the plan. */
export function historiskaAvkastningar(
  antalAr: number,
  val: Historikval,
): { historisktStartAr: number; perAr: Rate[] }[] {
  if (!Number.isInteger(antalAr) || antalAr < 1) {
    throw new RangeError("The number of years must be a whole number above zero");
  }
  if (val.aktieandel.numerator < 0n || subtractRates(ONE, val.aktieandel).numerator < 0n) {
    throw new RangeError("The share in stocks is between 0 and 1");
  }
  const years = Object.keys(AKTIEAVKASTNING_SVERIGE.real)
    .map(Number)
    .sort((a, b) => a - b);
  const first = years[0];
  const last = years.at(-1);
  if (first === undefined || last === undefined) throw new RangeError("No historical data");
  const ovrigt = multiplyRates(subtractRates(ONE, val.aktieandel), val.ovrigRealAvkastning);
  const blandad = (ar: number): Rate => {
    const aktier = AKTIEAVKASTNING_SVERIGE.real[ar];
    if (aktier === undefined) throw new RangeError(`No return for ${String(ar)}`);
    return addRates(multiplyRates(val.aktieandel, rateFromDecimal(aktier)), ovrigt);
  };
  const paths: { historisktStartAr: number; perAr: Rate[] }[] = [];
  const metod = val.metod ?? "historisk";
  const fro = val.fro ?? 1;
  if (!Number.isInteger(fro) || fro < 0 || fro > 0xffffffff) {
    throw new RangeError("The start value for the draws is a whole number from 0 to 2^32 - 1");
  }
  const n = years.length;
  const arVid = (index: number): number => {
    const ar = years[((index % n) + n) % n];
    if (ar === undefined) throw new RangeError("No historical data");
    return ar;
  };
  if (metod === "historisk") {
    for (let start = first; start + antalAr - 1 <= last; start += 1) {
      paths.push({
        historisktStartAr: start,
        perAr: Array.from({ length: antalAr }, (_, i) => blandad(start + i)),
      });
    }
    return paths;
  }
  if (metod === "cirkular") {
    for (let index = 0; index < n; index += 1) {
      paths.push({
        historisktStartAr: arVid(index),
        perAr: Array.from({ length: antalAr }, (_, i) => blandad(arVid(index + i))),
      });
    }
    return paths;
  }
  if ((metod as string) !== "block")
    throw new RangeError("Unknown method for the runs through history");
  for (let k = 0; k < ANTAL_BLOCKFORLOPP; k += 1) {
    // A generator for each run: run k of a longer plan is run k of a shorter one with years
    // added, so changing the length of the plan does not reshuffle everything.
    const nasta = slump((Math.imul(fro, 0x9e3779b1) + k) >>> 0);
    const perAr: Rate[] = [];
    let forstaAr: number | null = null;
    while (perAr.length < antalAr) {
      // The remainder of a 32-bit number: the slight unevenness over 142 years is far below
      // anything the result can show.
      const index = nasta() % n;
      forstaAr ??= arVid(index);
      for (let i = 0; i < BLOCKLANGD && perAr.length < antalAr; i += 1) {
        perAr.push(blandad(arVid(index + i)));
      }
    }
    paths.push({ historisktStartAr: forstaAr ?? first, perAr });
  }
  return paths;
}

function percentil(sorted: readonly Ore[], hundradelar: number): Ore {
  // Nearest rank: the smallest value with at least that share of the runs at or below it.
  const rank = Math.max(1, Math.ceil((hundradelar * sorted.length) / 100));
  const value = sorted[rank - 1];
  if (value === undefined) throw new RangeError("No runs");
  return value;
}

/**
 * Run the household's plan once for each historical stretch. Throws if the plan is longer
 * than the data.
 */
export function historiskaForlopp(h: Hushall, val: Historikval): Traced<Historik> {
  const antalAr = h.tillAr - h.startAr + 1;
  const paths = historiskaAvkastningar(antalAr, val);
  if (paths.length === 0) throw new RangeError("The plan is longer than the historical data");
  const utanFall: Hushall = {
    startAr: h.startAr,
    regelAr: h.regelAr,
    tillAr: h.tillAr,
    personer: h.personer,
    utgifterPerAr: h.utgifterPerAr,
    realAvkastning: h.realAvkastning,
    kommunalSkattesats: h.kommunalSkattesats,
    begravningsavgiftssats: h.begravningsavgiftssats,
    ...(h.avgift === undefined ? {} : { avgift: h.avgift }),
    ...(h.handelser === undefined ? {} : { handelser: h.handelser }),
    ...(h.utgiftsandringar === undefined ? {} : { utgiftsandringar: h.utgiftsandringar }),
  };
  const forlopp: Forlopp[] = paths.map((path) => {
    const { result } = projiceraHushall({ ...utanFall, realAvkastningPerAr: path.perAr });
    return {
      historisktStartAr: path.historisktStartAr,
      haller: result.haller,
      forstaUnderskottAr: result.forstaUnderskottAr,
      tillgangarVidAretsSlut: result.ar.map((y) => y.tillgangarVidAretsSlut),
    };
  });
  const percentiler = Array.from({ length: antalAr }, (_, i) => {
    const sorted = forlopp
      .map((f) => f.tillgangarVidAretsSlut[i])
      .filter((v): v is Ore => v !== undefined)
      .sort((a, b) => a - b);
    return {
      p10: percentil(sorted, 10),
      median: percentil(sorted, 50),
      p90: percentil(sorted, 90),
    };
  });
  const antalSomHaller = forlopp.filter((f) => f.haller).length;
  const dataAr = Object.keys(AKTIEAVKASTNING_SVERIGE.real).map(Number);
  const dataFranAr = Math.min(...dataAr);
  const dataTillAr = Math.max(...dataAr);
  const metod = val.metod ?? "historisk";
  return {
    result: {
      metod,
      forlopp,
      antal: forlopp.length,
      antalSomHaller,
      dataFranAr,
      dataTillAr,
      percentiler,
    },
    trace: [
      {
        kind: "historik.forlopp",
        year: h.regelAr,
        figures: [],
        inputs: {
          kalla: AKTIEAVKASTNING_SVERIGE.source.title,
          kalla_last: AKTIEAVKASTNING_SVERIGE.source.readOn,
          data_fran_ar: dataFranAr,
          data_till_ar: dataTillAr,
          planens_langd_ar: antalAr,
          aktieandel: rateToString(val.aktieandel),
          ovrig_real_avkastning: rateToString(val.ovrigRealAvkastning),
          antal_forlopp: forlopp.length,
          metod,
          blocklangd_ar: metod === "block" ? BLOCKLANGD : null,
          startvarde_for_dragningar: metod === "block" ? (val.fro ?? 1) : null,
        },
        output: antalSomHaller,
      },
    ],
  };
}
