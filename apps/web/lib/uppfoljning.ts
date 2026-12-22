import { oreFromSek } from "@frihetsplan/rules";
import { projiceraHushall, tidigasteSlutaJobbaAr, type Hushall } from "@frihetsplan/sim";
import { SENASTE_SLUTALDER, tolka, type PlanData } from "./plan";

/**
 * Following a plan (ADR 0015): what the user actually had on given days, set against what the
 * plan said they would have. All amounts are whole kronor unless a name says öre.
 */
export interface Avstamning {
  readonly id: string;
  /** ISO date, for example "2027-03-31". */
  readonly datum: string;
  readonly isk: number;
  readonly kf: number;
  readonly af: number;
  readonly ovrigt: number;
  readonly insatt: number | null;
  readonly anteckning: string | null;
  /**
   * The earliest year to stop that the site showed when the check-in was made, and the rules
   * year it was worked out with. Null when it was not recorded.
   */
  readonly prognos_ar: number | null;
  readonly prognos_regelar: number | null;
}

export const summa = (a: Avstamning): number => a.isk + a.kf + a.af;

const DAY = 24 * 60 * 60 * 1000;

/** Years between two ISO dates, as a fraction. */
export function arMellan(fran: string, till: string): number {
  return (Date.parse(till) - Date.parse(fran)) / (365.25 * DAY);
}

/**
 * What a series of year-end values says for a moment `t` years after its start, on a straight
 * line between the two nearest points. `start` is the value at t = 0.
 */
export function vardeVid(start: number, vidAretsSlut: readonly number[], t: number): number {
  if (t <= 0) return start;
  const points = [start, ...vidAretsSlut];
  const i = Math.min(points.length - 2, Math.floor(t));
  const a = points[i] ?? start;
  const b = points[i + 1] ?? a;
  return a + (b - a) * Math.min(1, t - i);
}

export interface Planbana {
  /** The plan's own starting sum, kronor. */
  readonly start: number;
  /** Expected sum at the end of each plan year for the three return assumptions, kronor. */
  readonly forsiktig: readonly number[];
  readonly mellan: readonly number[];
  readonly gynnsam: readonly number[];
  readonly startAr: number;
  /** The earliest year everyone can stop with the plan's own figures, middle assumption. */
  readonly tidigasteAr: number | null;
}

function tidigast(hushall: Hushall, regelAr: number): number | null {
  const senast = Math.min(
    hushall.tillAr,
    Math.max(...hushall.personer.map((p) => p.fodelsear + SENASTE_SLUTALDER)),
  );
  return senast < regelAr ? null : tidigasteSlutaJobbaAr(hushall, regelAr, senast);
}

/**
 * The course the plan expects, or null if the plan is not complete. `planAr` is the year the
 * plan was saved: the course is read as years since then, so it is projected from that year.
 * Otherwise every age in the plan (when a pension starts, when the saving stops) would come a
 * year early for each year the rules have moved on. The earliest year is always from today's.
 */
export function planbana(
  plan: PlanData,
  regelAr: number,
  planAr: number = regelAr,
): Planbana | null {
  const idag = tolka(plan, regelAr);
  if (!idag.ok) return null;
  const fran = planAr < regelAr ? tolka(plan, regelAr, planAr) : idag;
  const tolkning = fran.ok ? fran : idag;
  const { hushall, avkastning } = tolkning.plan;
  const kr = (ore: number) => Math.round(ore / 100);
  const [forsiktig, mellan, gynnsam] = avkastning.map((realAvkastning) =>
    projiceraHushall({ ...hushall, realAvkastning }).result.ar.map((y) =>
      kr(y.tillgangarVidAretsSlut),
    ),
  );
  const start = kr(
    hushall.personer.reduce((sum, p) => sum + p.isk + (p.kf ?? 0) + (p.af?.varde ?? 0), 0),
  );
  return {
    start,
    forsiktig: forsiktig ?? [],
    mellan: mellan ?? [],
    gynnsam: gynnsam ?? [],
    startAr: hushall.startAr,
    tidigasteAr: tidigast(
      { ...idag.plan.hushall, realAvkastning: idag.plan.avkastning[1] },
      regelAr,
    ),
  };
}

/**
 * The plan's household with the middle return assumption. With a check-in, its sums replace the
 * plan's balances: with two people each sum is divided between them in the proportion the plan
 * had, and gains in an ordinary account are scaled with it. Null if the plan is not complete.
 */
export function hushallMedAvstamning(
  plan: PlanData,
  regelAr: number,
  a: Avstamning | null,
): Hushall | null {
  const tolkning = tolka(plan, regelAr);
  if (!tolkning.ok) return null;
  const { hushall, avkastning } = tolkning.plan;
  if (a === null) return { ...hushall, realAvkastning: avkastning[1] };
  const total = (pick: (p: Hushall["personer"][number]) => number) =>
    hushall.personer.reduce((sum, p) => sum + pick(p), 0);
  const andel = (del: number, hel: number, n: number) => (hel > 0 ? del / hel : 1 / n);
  const n = hushall.personer.length;
  const iskTot = total((p) => p.isk);
  const kfTot = total((p) => p.kf ?? 0);
  const afTot = total((p) => p.af?.varde ?? 0);
  const ore = (kr: number) => oreFromSek(String(Math.max(0, Math.round(kr))));
  const personer = hushall.personer.map((p) => {
    const afVarde = a.af * andel(p.af?.varde ?? 0, afTot, n);
    const kvot = p.af && p.af.varde > 0 ? p.af.omkostnadsbelopp / p.af.varde : 1;
    return {
      ...p,
      isk: ore(a.isk * andel(p.isk, iskTot, n)),
      kf: ore(a.kf * andel(p.kf ?? 0, kfTot, n)),
      af: { varde: ore(afVarde), omkostnadsbelopp: ore(afVarde * Math.min(1, kvot)) },
    };
  });
  return { ...hushall, personer, realAvkastning: avkastning[1] };
}

/** The earliest year to stop if the plan's accounts held what the check-in says. */
export function tidigastMedAvstamning(
  plan: PlanData,
  regelAr: number,
  a: Avstamning,
): number | null {
  const hushall = hushallMedAvstamning(plan, regelAr, a);
  return hushall === null ? null : tidigast(hushall, regelAr);
}

/**
 * What was actually paid in per month between the first and the last check-in, from the
 * amounts the user gave. Null with fewer than two check-ins or when no amounts were given.
 */
export function faktisktSparandePerManad(avstamningar: readonly Avstamning[]): number | null {
  const sorted = [...avstamningar].sort((x, y) => x.datum.localeCompare(y.datum));
  const forsta = sorted[0];
  const sista = sorted.at(-1);
  if (forsta === undefined || sista === undefined || forsta === sista) return null;
  const senare = sorted.slice(1);
  if (senare.some((a) => a.insatt === null)) return null;
  const manader = arMellan(forsta.datum, sista.datum) * 12;
  if (manader < 1) return null;
  return Math.round(senare.reduce((sum, a) => sum + (a.insatt ?? 0), 0) / manader);
}

export interface Lage {
  /** Kronor in the plan's accounts at the latest check-in. */
  readonly nu: number;
  /** What the plan's middle assumption expected for that day. */
  readonly forvantat: number;
  /** `nu` minus `forvantat`. */
  readonly skillnad: number;
  /** Change since the previous check-in, and how much of it was paid in, if known. */
  readonly sedanSist: { readonly forandring: number; readonly insatt: number | null } | null;
}

/** Where the latest check-in stands against the plan. `planensDatum` is when the plan was saved. */
export function lage(
  bana: Planbana,
  planensDatum: string,
  avstamningar: readonly Avstamning[],
): Lage | null {
  const sorted = [...avstamningar].sort((x, y) => x.datum.localeCompare(y.datum));
  const senaste = sorted.at(-1);
  if (senaste === undefined) return null;
  const forra = sorted.at(-2);
  const forvantat = Math.round(
    vardeVid(bana.start, bana.mellan, arMellan(planensDatum, senaste.datum)),
  );
  return {
    nu: summa(senaste),
    forvantat,
    skillnad: summa(senaste) - forvantat,
    sedanSist:
      forra === undefined
        ? null
        : { forandring: summa(senaste) - summa(forra), insatt: senaste.insatt },
  };
}
