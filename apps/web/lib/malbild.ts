import {
  addOre,
  applyRate,
  ore,
  rateFromDecimal,
  subtractRates,
  type Ore,
  type Rate,
} from "@frihetsplan/rules";
import { projiceraHushall, tidigasteSlutaJobbaAr, type Hushall } from "@frihetsplan/sim";
import { SENASTE_SLUTALDER } from "./plan";

/**
 * The target picture for someone following a plan (ADR 0015): how much is needed today for the
 * plan to hold, and what a change in saving, spending or working years does to the earliest
 * year to stop. Everything is calculated by the projection for this household; nothing here
 * is a rule of thumb. All of it uses one return assumption, the one in the household passed in.
 */

/** Every account of every person times `faktor` (as a decimal string, for example "1.25"). */
function skala(h: Hushall, faktor: string): Hushall {
  const f = rateFromDecimal(faktor);
  const s = (v: Ore) => applyRate(v, f, "floor");
  return {
    ...h,
    personer: h.personer.map((p) => ({
      ...p,
      isk: s(p.isk),
      ...(p.kf === undefined ? {} : { kf: s(p.kf) }),
      ...(p.af === undefined
        ? {}
        : { af: { varde: s(p.af.varde), omkostnadsbelopp: s(p.af.omkostnadsbelopp) } }),
    })),
  };
}

export function kapital(h: Hushall): number {
  return h.personer.reduce((sum, p) => sum + p.isk + (p.kf ?? 0) + (p.af?.varde ?? 0), 0);
}

const haller = (h: Hushall) => projiceraHushall(h).result.haller;

/**
 * The smallest sum in the accounts today, in öre, with which the plan holds, keeping the
 * proportions between the accounts. Null if not even twenty times today's sum is enough, or
 * if there is nothing in the accounts to scale.
 */
export function behovIdag(h: Hushall): number | null {
  const nu = kapital(h);
  if (nu === 0) return haller(h) ? 0 : null;
  if (haller(skala(h, "0"))) return 0;
  let low = 0;
  let high = 1;
  while (!haller(skala(h, String(high)))) {
    low = high;
    high *= 2;
    if (high > 32) return null;
  }
  // Fourteen halvings: within about a hundredth of a percent of the sum.
  for (let i = 0; i < 14; i += 1) {
    const mid = (low + high) / 2;
    if (haller(skala(h, mid.toFixed(6)))) high = mid;
    else low = mid;
  }
  return Math.ceil(nu * high);
}

/** The household with nobody saving anything more. */
export function utanSparande(h: Hushall): Hushall {
  return { ...h, personer: h.personer.map((p) => ({ ...p, sparandePerAr: ore(0) })) };
}

export function tidigasteAr(h: Hushall): number | null {
  const senast = Math.min(
    h.tillAr,
    Math.max(...h.personer.map((p) => p.fodelsear + SENASTE_SLUTALDER)),
  );
  return senast < h.startAr ? null : tidigasteSlutaJobbaAr(h, h.startAr, senast);
}

export interface Spak {
  readonly id: string;
  /** Kronor per month, positive or negative; zero for the plan as it is. */
  readonly belopp: number;
  readonly sort: "plan" | "sparande" | "utgifter";
  readonly tidigasteAr: number | null;
}

const perAr = (krPerManad: number): Ore => ore(krPerManad * 12 * 100);

/** What the household saves per month in the plan, in kronor, before any age it stops at. */
function sparandeNu(h: Hushall): number {
  return h.personer.reduce((sum, p) => sum + p.sparandePerAr, 0) / 1200;
}

/**
 * One variation of the household. Saving changes as in `medSparande`: shared as it is in the
 * plan, so these rows agree with the curve and the target solver.
 */
export function varianter(
  h: Hushall,
): { id: string; belopp: number; sort: Spak["sort"]; hushall: Hushall }[] {
  const sparare = h.personer.findIndex((p) => p.lonPerAr > 0);
  const sparar = (kr: number): Hushall => medSparande(h, Math.max(0, sparandeNu(h) + kr));
  const medUtgifter = (kr: number): Hushall => ({
    ...h,
    utgifterPerAr: ore(Math.max(0, addOre(h.utgifterPerAr, perAr(kr)))),
  });
  return [
    { id: "plan", belopp: 0, sort: "plan" as const, hushall: h },
    ...(sparare === -1
      ? []
      : [1000, 3000].map((kr) => ({
          id: `sparande+${String(kr)}`,
          belopp: kr,
          sort: "sparande" as const,
          hushall: sparar(kr),
        }))),
    ...[-3000, -1000, 1000, 3000].map((kr) => ({
      id: `utgifter${kr > 0 ? "+" : ""}${String(kr)}`,
      belopp: kr,
      sort: "utgifter" as const,
      hushall: medUtgifter(kr),
    })),
  ];
}

export function spak(variant: ReturnType<typeof varianter>[number]): Spak {
  return {
    id: variant.id,
    belopp: variant.belopp,
    sort: variant.sort,
    tidigasteAr: tidigasteAr(variant.hushall),
  };
}

export interface Malbild {
  /** In the accounts today, öre. */
  readonly nu: number;
  /** Needed today for the plan to hold as written, öre. */
  readonly behov: number | null;
  /** Needed today for the plan to hold with no more saving, öre. */
  readonly behovUtanSparande: number | null;
  /** In the accounts at the end of the last year anyone works, as the plan goes, öre. */
  readonly vidSlut: number;
  readonly slutAr: number;
}

export function malbild(h: Hushall): Malbild {
  const slutAr = Math.max(
    h.startAr,
    ...h.personer.filter((p) => p.lonPerAr > 0).map((p) => p.fodelsear + p.slutaJobbaAlder),
  );
  const ar = projiceraHushall(h).result.ar;
  const sistaArbetsar = ar.find((y) => y.ar === slutAr - 1) ?? ar[0];
  return {
    nu: kapital(h),
    behov: behovIdag(h),
    behovUtanSparande: behovIdag(utanSparande(h)),
    vidSlut: sistaArbetsar?.tillgangarVidAretsSlut ?? kapital(h),
    slutAr,
  };
}

export type Sparkrav =
  /** The plan already holds if everyone stops that year. */
  | { readonly utfall: "haller_redan" }
  /** Kronor more per month, to the nearest hundred above, that makes it hold. */
  | { readonly utfall: "spara_mer"; readonly krPerManad: number }
  /** Not even the most that the wages after tax leave room for makes it hold. */
  | { readonly utfall: "gar_inte" };

/** The household with everyone working until `malAr`. */
function slutarAr(h: Hushall, malAr: number): Hushall {
  return {
    ...h,
    personer: h.personer.map((p) => ({ ...p, slutaJobbaAlder: malAr - p.fodelsear })),
  };
}

/**
 * How much more the household would have to save per month for the plan to hold if everyone
 * stops working in `malAr`. Only saving is changed, shared between the people as it is in the
 * plan (the same way as in `medSparande`, so the answer agrees with the curve), and never past
 * what the wages after tax leave in that case (`loneutrymme`). The answer is run through the
 * same projection as everything else.
 */
export function sparkravForAr(h: Hushall, malAr: number): Sparkrav {
  const bas = slutarAr(h, malAr);
  if (haller(bas)) return { utfall: "haller_redan" };
  const utrymme = loneutrymme(h, malAr);
  const med = (kr: number): Hushall => medSparande(bas, utrymme.sparande + kr);
  if (utrymme.hogstaExtra === 0 || !haller(med(utrymme.hogstaExtra))) return { utfall: "gar_inte" };
  let low = 0;
  let high = utrymme.hogstaExtra;
  while (high - low > 100) {
    const mid = Math.round((low + high) / 200) * 100;
    if (haller(med(mid))) high = mid;
    else low = mid;
  }
  return { utfall: "spara_mer", krPerManad: high };
}

export interface Milstolpe {
  readonly id: "buffert" | "ett_ar" | "utan_insattningar" | "forsiktigt" | "sluta_i_dag";
  /** What the accounts would have to hold today, öre. Null when no sum is enough. */
  readonly mal: number | null;
  readonly nadd: boolean;
  /** Öre still missing; zero when reached, null when no sum is enough. */
  readonly saknas: number | null;
  /**
   * How far the accounts have come toward the sum, in tenths of a percent, rounded down so
   * that a goal never shows as reached before it is. Null when no sum is enough.
   */
  readonly promille: number | null;
}

/**
 * Nearer goals on the way: each is a sum the accounts would have to hold today. `forsiktig` is
 * the same household with the careful return assumption.
 */
export function milstolpar(h: Hushall, forsiktig: Hushall): Milstolpe[] {
  const nu = kapital(h);
  const slutaIdag: Hushall = utanSparande({
    ...h,
    personer: h.personer.map((p) => ({
      ...p,
      slutaJobbaAlder: Math.min(p.slutaJobbaAlder, h.startAr - p.fodelsear),
    })),
  });
  const mal: [Milstolpe["id"], number | null][] = [
    ["buffert", Math.round(h.utgifterPerAr / 2)],
    ["ett_ar", h.utgifterPerAr],
    ["utan_insattningar", behovIdag(utanSparande(h))],
    ["forsiktigt", behovIdag(forsiktig)],
    ["sluta_i_dag", behovIdag(slutaIdag)],
  ];
  return mal.map(([id, m]) => ({
    id,
    mal: m,
    nadd: m !== null && nu >= m,
    saknas: m === null ? null : Math.max(0, m - nu),
    promille: m === null ? null : m <= nu ? 1000 : Math.floor((nu * 1000) / m),
  }));
}

/**
 * The highest spending per month, in whole hundreds of kronor, with which the plan still
 * holds. Null if it does not hold even with no spending at all.
 */
export function hogstaUtgifter(h: Hushall): number | null {
  const med = (kr: number): Hushall => ({ ...h, utgifterPerAr: perAr(kr) });
  if (!haller(med(0))) return null;
  let low = 0;
  let high = 1000;
  while (haller(med(high))) {
    low = high;
    high *= 2;
    if (high > 512_000) return low;
  }
  while (high - low > 100) {
    const mid = Math.round((low + high) / 200) * 100;
    if (haller(med(mid))) low = mid;
    else high = mid;
  }
  return low;
}

export interface Stresstest {
  readonly id: "plan" | "borsfall" | "lagre_pension" | "hogre_utgifter" | "langre_liv";
  readonly haller: boolean;
  /** The last year fully paid for: the year before the first shortfall, or the plan's last. */
  readonly sistaAr: number;
  readonly tillAr: number;
  /** In the accounts at the end of the last year, öre. Zero when the money ran out. */
  readonly kvarVidSlut: number;
  /** The lowest year-end sum from the year the first person stops, öre. */
  readonly lagstaSaldo: number;
  /** The earliest year to stop with this change in place. Null if no year works. */
  readonly tidigasteAr: number | null;
  /** More in the accounts today that would make it hold, öre. Zero when it holds. */
  readonly saknasIdag: number | null;
}

/**
 * The household with all its spending scaled by `faktor`: the plan's spending and every
 * lasting change to it, so that "10 % higher" is 10 % higher in every year.
 */
export function medUtgiftsfaktor(h: Hushall, faktor: Rate): Hushall {
  return {
    ...h,
    utgifterPerAr: applyRate(h.utgifterPerAr, faktor, "floor"),
    ...(h.utgiftsandringar === undefined
      ? {}
      : {
          utgiftsandringar: h.utgiftsandringar.map((x) => ({
            ...x,
            // A decrease is rounded down like the spending, so that it never exceeds it.
            beloppPerAr: applyRate(x.beloppPerAr, faktor, "floor"),
          })),
        }),
  };
}

/** Each test changes one thing in the plan. The figures of the changes are in the labels. */
export const STRESS = { borsfall: "40", pension: "20", utgifter: "10", alder: 105 } as const;

export function stresstester(h: Hushall): Stresstest[] {
  const forstaSlut = Math.max(
    h.startAr,
    Math.min(...h.personer.map((p) => p.fodelsear + p.slutaJobbaAlder)),
  );
  const yngst = Math.max(...h.personer.map((p) => p.fodelsear));
  const skala = (v: Ore, procent: string) =>
    applyRate(v, rateFromDecimal(String(Number(procent) / 100 + 1)), "floor");
  const varianter: [Stresstest["id"], Hushall][] = [
    ["plan", h],
    [
      "borsfall",
      { ...h, borsfall: { ar: forstaSlut, andel: rateFromDecimal(`0.${STRESS.borsfall}`) } },
    ],
    [
      "lagre_pension",
      {
        ...h,
        personer: h.personer.map((p) => ({
          ...p,
          pensioner: p.pensioner.map((x) => ({
            ...x,
            beloppPerAr: skala(x.beloppPerAr, `-${STRESS.pension}`),
          })),
        })),
      },
    ],
    [
      "hogre_utgifter",
      medUtgiftsfaktor(h, rateFromDecimal(String(Number(STRESS.utgifter) / 100 + 1))),
    ],
    ["langre_liv", { ...h, tillAr: Math.max(h.tillAr, yngst + STRESS.alder) }],
  ];
  const senast = Math.min(
    h.tillAr,
    Math.max(...h.personer.map((p) => p.fodelsear + SENASTE_SLUTALDER)),
  );
  const nu = kapital(h);
  return varianter.map(([id, variant]) => {
    const r = projiceraHushall(variant).result;
    const efterSlut = r.ar.filter((y) => y.ar >= forstaSlut);
    const behov = r.haller ? nu : behovIdag(variant);
    return {
      id,
      haller: r.haller,
      sistaAr: r.forstaUnderskottAr === null ? variant.tillAr : r.forstaUnderskottAr - 1,
      tillAr: variant.tillAr,
      kvarVidSlut: r.haller ? (r.ar.at(-1)?.tillgangarVidAretsSlut ?? 0) : 0,
      lagstaSaldo: Math.min(...efterSlut.map((y) => y.tillgangarVidAretsSlut)),
      tidigasteAr:
        senast < h.startAr
          ? null
          : id === "borsfall"
            ? // The fall follows the year that is tried, as in the plan's own result.
              tidigasteSlutaJobbaAr(h, h.startAr, senast, rateFromDecimal(`0.${STRESS.borsfall}`))
            : tidigasteAr(variant),
      saknasIdag: behov === null ? null : Math.max(0, behov - nu),
    };
  });
}

/**
 * What a one-off cost does to the earliest year to stop: the same plan with and without the
 * amount going out in `ar`. The projection works in whole years, so the answer is in years.
 */
export function kopetsKostnad(
  h: Hushall,
  kronor: number,
  ar: number,
): { readonly utan: number | null; readonly med: number | null } {
  const med: Hushall = {
    ...h,
    handelser: [...(h.handelser ?? []), { ar, typ: "ut", belopp: ore(kronor * 100) }],
  };
  return { utan: tidigasteAr(h), med: tidigasteAr(med) };
}

export interface Vadom {
  readonly id: "sparar_mer" | "lagre_utgifter" | "lagre_avkastning";
  readonly tidigasteAr: number | null;
  /**
   * How much more (or less) the accounts hold at the end of the last year with a wage, öre,
   * with the ages in the plan. The projection works in whole years, so this is a year-end sum.
   */
  readonly merVidSlut: number;
  /** The year the wage stops in the plan. */
  readonly slutAr: number;
}

/** The figures of the changes below, for the labels. */
export const VADOM = { sparande: 1000, utgifter: "10", avkastning: "1" } as const;

/**
 * A few changes tried on the plan without touching what the user typed: the earliest year to
 * stop with each. One thing changes at a time.
 */
export function vadHanderOm(h: Hushall): Vadom[] {
  const sparare = h.personer.findIndex((p) => p.lonPerAr > 0);
  const varianter: [Vadom["id"], Hushall | null][] = [
    ["sparar_mer", sparare === -1 ? null : medSparande(h, sparandeNu(h) + VADOM.sparande)],
    [
      "lagre_utgifter",
      medUtgiftsfaktor(h, rateFromDecimal(String(1 - Number(VADOM.utgifter) / 100))),
    ],
    [
      "lagre_avkastning",
      {
        ...h,
        realAvkastning: subtractRates(
          h.realAvkastning,
          rateFromDecimal(String(Number(VADOM.avkastning) / 100)),
        ),
      },
    ],
  ];
  const slutAr = Math.max(
    h.startAr,
    ...h.personer.filter((p) => p.lonPerAr > 0).map((p) => p.fodelsear + p.slutaJobbaAlder),
  );
  const vidSlut = (x: Hushall): number => {
    const ar = projiceraHushall(x).result.ar;
    return (ar.find((y) => y.ar === slutAr - 1) ?? ar[0])?.tillgangarVidAretsSlut ?? 0;
  };
  const bas = vidSlut(h);
  return varianter.flatMap(([id, v]) =>
    v === null ? [] : [{ id, tidigasteAr: tidigasteAr(v), merVidSlut: vidSlut(v) - bas, slutAr }],
  );
}

export interface Hallbarhetskarta {
  /** The years tried for everyone to stop working, in order. */
  readonly ar: readonly number[];
  /** Spending per month, kronor, highest first. */
  readonly utgifter: readonly number[];
  /** One row per spending level: for each year, the first year with a shortfall, or null. */
  readonly underskott: readonly (readonly (number | null)[])[];
  /** Where the plan itself is in the grid, when it is inside it. */
  readonly planens: { readonly ar: number; readonly utgifter: number };
}

/** Steps of spending around the plan's own, in percent. */
export const KARTSTEG = [30, 20, 10, 0, -10, -20, -30] as const;

/**
 * Whether the plan holds for each combination of the year everyone stops working and the
 * spending afterwards. One projection per cell, with the return assumption in `h`.
 */
export function hallbarhetskarta(h: Hushall): Hallbarhetskarta {
  const slut = Math.max(
    h.startAr,
    ...h.personer.filter((p) => p.lonPerAr > 0).map((p) => p.fodelsear + p.slutaJobbaAlder),
  );
  const senast = Math.min(
    h.tillAr,
    Math.max(...h.personer.map((p) => p.fodelsear + SENASTE_SLUTALDER)),
  );
  const forsta = Math.max(h.startAr, Math.min(slut - 7, senast - 13));
  const ar = Array.from({ length: 14 }, (_, i) => forsta + i).filter((y) => y <= senast);
  const nu = h.utgifterPerAr / 1200;
  const utgifter = KARTSTEG.map((p) => Math.round((nu * (100 + p)) / 100 / 100) * 100);
  return {
    ar,
    utgifter,
    planens: { ar: slut, utgifter: Math.round(nu / 100) * 100 },
    underskott: utgifter.map((kr) =>
      ar.map(
        (y) =>
          projiceraHushall({
            ...h,
            utgifterPerAr: perAr(kr),
            personer: h.personer.map((p) => ({ ...p, slutaJobbaAlder: y - p.fodelsear })),
          }).result.forstaUnderskottAr,
      ),
    ),
  };
}

export interface Sparutrymme {
  /** What the household saves per month in the plan, kronor. */
  readonly nu: number;
  /**
   * The lowest saving per month, in whole hundreds of kronor, with which the plan still holds
   * with the ages in it. Null when the plan does not hold even with today's saving.
   */
  readonly krav: number | null;
}

/**
 * How much of today's saving the plan needs, with the ages in the plan and the return
 * assumption in `h`. Everyone's saving is scaled by the same share.
 */
export function sparutrymme(h: Hushall): Sparutrymme {
  const nu = Math.round(h.personer.reduce((sum, p) => sum + p.sparandePerAr, 0) / 1200);
  if (!haller(h)) return { nu, krav: null };
  if (nu === 0) return { nu, krav: 0 };
  const med = (kr: number): Hushall => ({
    ...h,
    personer: h.personer.map((p) => ({
      ...p,
      sparandePerAr: ore(Math.round((p.sparandePerAr * kr) / nu)),
    })),
  });
  if (haller(med(0))) return { nu, krav: 0 };
  let low = 0;
  let high = Math.ceil(nu / 100) * 100;
  while (high - low > 100) {
    const mid = Math.round((low + high) / 200) * 100;
    if (haller(med(mid))) high = mid;
    else low = mid;
  }
  return { nu, krav: Math.min(high, nu) };
}

/** The household with its saving per month set to `kronor` in total, shared as it is today. */
export function medSparande(h: Hushall, kronor: number): Hushall {
  const nu = h.personer.reduce((sum, p) => sum + p.sparandePerAr, 0);
  const forsta = h.personer.findIndex((p) => p.lonPerAr > 0);
  return {
    ...h,
    personer: h.personer.map((p, i) => ({
      ...p,
      sparandePerAr:
        nu > 0
          ? ore(Math.round((p.sparandePerAr * kronor * 1200) / nu))
          : i === Math.max(forsta, 0)
            ? perAr(kronor)
            : ore(0),
    })),
  };
}

/**
 * The earliest year to stop for each saving per month in `nivaer`, with the return in `h`:
 * the points of one line in the curve of saving against year. Whole years, so the line is a
 * staircase.
 */
export function frihetskurva(h: Hushall, nivaer: readonly number[]): (number | null)[] {
  return nivaer.map((kronor) => tidigasteAr(medSparande(h, kronor)));
}

export interface Loneutrymme {
  /**
   * The household's wages after tax, kronor per month, counted without any pension paid in the
   * same years and at their lowest over the years everyone works (the tax changes with age).
   * Zero when there is no year in which everyone works.
   */
  readonly lonEfterSkatt: number;
  /** What the plan saves per month, kronor. */
  readonly sparande: number;
  /**
   * The most that could be saved on top of that, in whole hundreds of kronor, with the saving
   * shared between the people as it is in the plan: nobody saves more than their own wage
   * after tax. Saving more would be money from nowhere.
   */
  readonly hogstaExtra: number;
}

/**
 * How much room the wages leave for more saving. With `malAr`, in the case the target solver
 * works with: everyone works until that year. Without it, the plan as it is written.
 */
export function loneutrymme(h: Hushall, malAr?: number): Loneutrymme {
  const fall = malAr === undefined ? h : slutarAr(h, malAr);
  // Pensions are left out so that only the wage is measured.
  const utanPension: Hushall = {
    ...fall,
    personer: fall.personer.map((p) => ({ ...p, pensioner: [] })),
  };
  // Saving is paid in only in the years everyone works.
  const arbetsar = projiceraHushall(utanPension).result.ar.filter((y) =>
    y.personer.every((p) => p.arbetar),
  );
  const sparat = fall.personer.map((p) => p.sparandePerAr / 1200);
  const sparande = Math.round(sparat.reduce((sum, kr) => sum + kr, 0));
  if (arbetsar.length === 0) return { lonEfterSkatt: 0, sparande, hogstaExtra: 0 };
  const netto = fall.personer.map((_, i) =>
    Math.floor(Math.min(...arbetsar.map((y) => y.personer[i]?.inkomstEfterSkatt ?? 0)) / 1200),
  );
  const lonEfterSkatt = netto.reduce((sum, kr) => sum + kr, 0);
  // The total at which the first person reaches their own wage, when all are scaled alike.
  const hogst =
    sparande > 0
      ? Math.min(
          ...netto.map((kr, i) => {
            const del = sparat[i] ?? 0;
            return del > 0 ? (kr * sparande) / del : Infinity;
          }),
        )
      : (netto[
          Math.max(
            0,
            fall.personer.findIndex((p) => p.lonPerAr > 0),
          )
        ] ?? 0);
  return {
    lonEfterSkatt,
    sparande,
    hogstaExtra: Math.max(0, Math.floor((Math.min(hogst, lonEfterSkatt) - sparande) / 100) * 100),
  };
}

/**
 * The most the household could save per month in total, in whole hundreds of kronor, with the
 * saving shared as in the plan and everyone working until the last stop year in it. Where the
 * curve of saving against year ends: past it the saving would be more than the wage.
 */
export function hogstaSparande(h: Hushall): number {
  const sistaSlutar = Math.max(
    h.startAr + 1,
    ...h.personer.map((p) => p.fodelsear + p.slutaJobbaAlder),
  );
  const utrymme = loneutrymme(h, sistaSlutar);
  return Math.floor((utrymme.sparande + utrymme.hogstaExtra) / 100) * 100;
}
