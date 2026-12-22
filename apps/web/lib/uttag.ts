import { projiceraHushall, type Hushall, type Konto } from "@frihetsplan/sim";
import { ORDNINGAR } from "./plan";

/**
 * The withdrawal plan: what the projection takes from which account each year after the first
 * person has stopped working, and what the same plan costs in tax with the accounts used in
 * another order. Everything is the projection's own figures for one return assumption; nothing
 * is ranked or recommended.
 */

export interface Uttagsar {
  readonly ar: number;
  /** The first person's age. */
  readonly alder: number;
  /** Wage and pension before tax, everyone, öre. */
  readonly inkomst: number;
  /** Income tax and fees, öre. */
  readonly inkomstskatt: number;
  /** Taken out of the accounts, including tax paid from them, öre. */
  readonly uttag: number;
  /** Tax on the savings this year, öre. */
  readonly kapitalskatt: number;
  readonly isk: number;
  readonly kf: number;
  readonly af: number;
  readonly underskott: number;
}

/** One row per year from the year the first person no longer works. */
export function uttagsplan(h: Hushall): Uttagsar[] {
  const { ar } = projiceraHushall(h).result;
  const forsta = ar.findIndex((y) => y.personer.some((p) => !p.arbetar));
  if (forsta === -1) return [];
  const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
  return ar.slice(forsta).map((y) => ({
    ar: y.ar,
    alder: y.personer[0]?.alder ?? 0,
    inkomst: sum(y.personer.map((p) => p.lon + p.pension)),
    inkomstskatt: sum(y.personer.map((p) => p.skatt)),
    uttag: sum(y.personer.map((p) => p.uttag)),
    kapitalskatt: sum(y.personer.map((p) => p.kapitalskatt)),
    isk: sum(y.personer.map((p) => p.iskVidAretsSlut)),
    kf: sum(y.personer.map((p) => p.kfVidAretsSlut)),
    af: sum(y.personer.map((p) => p.afVidAretsSlut)),
    underskott: y.underskott,
  }));
}

/** The kinds of account the household has money in, or pays in to. */
export function kontoslag(h: Hushall): Konto[] {
  const har = (k: Konto) =>
    h.personer.some(
      (p) =>
        (p.sparaI ?? "isk") === k ||
        (k === "isk" ? p.isk : k === "kf" ? (p.kf ?? 0) : (p.af?.varde ?? 0)) > 0,
    );
  return (["isk", "kf", "af"] as const).filter(har);
}

export interface Ordningsutfall {
  /** The accounts the household has, in the order they are used. */
  readonly ordning: readonly Konto[];
  /** True for the order the plan itself uses (the first person's). */
  readonly planens: boolean;
  readonly haller: boolean;
  readonly forstaUnderskottAr: number | null;
  /** Income tax and tax on the savings over the whole plan, öre. */
  readonly summaSkatt: number;
  /** Tax that would fall due if what is left in ordinary accounts were sold at the end, öre. */
  readonly latentSkatt: number;
  readonly kvarVidSlut: number;
}

/**
 * The same plan with the accounts used in each possible order, the same order for everyone in
 * the household. Orders that differ only in accounts the household does not have are shown
 * once. Empty when there is only one kind of account, since there is then nothing to order.
 */
export function ordningsjamforelse(h: Hushall): Ordningsutfall[] {
  const slag = kontoslag(h);
  if (slag.length < 2) return [];
  const egen = (h.personer[0]?.uttagsordning ?? ["isk", "kf", "af"]).filter((k) =>
    slag.includes(k),
  );
  const sedda = new Set<string>();
  const ut: Ordningsutfall[] = [];
  for (const text of ORDNINGAR) {
    const hel = text.split(",") as Konto[];
    const ordning = hel.filter((k) => slag.includes(k));
    const nyckel = ordning.join(",");
    if (sedda.has(nyckel)) continue;
    sedda.add(nyckel);
    const r = projiceraHushall({
      ...h,
      personer: h.personer.map((p) => ({ ...p, uttagsordning: hel })),
    }).result;
    ut.push({
      ordning,
      planens: nyckel === egen.join(","),
      haller: r.haller,
      forstaUnderskottAr: r.forstaUnderskottAr,
      summaSkatt: r.summaSkatt,
      latentSkatt: r.latentSkattVidPlanensSlut,
      kvarVidSlut: r.ar.at(-1)?.tillgangarVidAretsSlut ?? 0,
    });
  }
  return ut;
}
