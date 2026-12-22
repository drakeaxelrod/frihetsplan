/**
 * Occupational pension payout limits: the tax-law floor (inkomstskattelagen 58 kap. 10-11 §§)
 * from the year's figures, and the scheme rules from data/tjanstepensionsavtal.ts.
 */
import {
  PREMIE_RAKNAS_INTE_OVER_INKOMSTBASBELOPP,
  TJANSTEPENSIONSAVTAL,
  type Tjanstepensionsavtal,
} from "../data/tjanstepensionsavtal";
import { sekFigure, yearsFigure } from "./data";
import {
  addOre,
  applyRate,
  decimalFromOre,
  maxOre,
  minOre,
  multiplyRates,
  ore,
  oreFromDecimal,
  rateFromDecimal,
  rateFromPercent,
  subOre,
  type Ore,
} from "./money";
import type { Traced } from "./trace";
import { pensionsaldrar } from "./pensionsalder";

export { TJANSTEPENSIONSAVTAL, type Tjanstepensionsavtal };

export type Avtal = keyof typeof TJANSTEPENSIONSAVTAL;

export type UttagProblem =
  /** Starts before the earliest age. */
  | "for_tidigt"
  /** Shorter than the shortest period that applies. */
  | "for_kort_tid"
  /** Longer than the longest fixed period the scheme's default insurer states. */
  | "for_lang_tid"
  /**
   * Shorter than the scheme's ordinary shortest period, which the scheme allows only on
   * conditions the engine does not check (for SAF-LO: stopping work entirely, among others).
   */
  | "sarskilda_villkor";

export interface Uttagsval {
  readonly franAlder: number;
  /** Years of payout, or null for lifelong. */
  readonly ar: number | null;
  /** The scheme, if it is one the engine knows. */
  readonly avtal?: Avtal;
  /** Needed for schemes whose earliest age follows the lowest age for state pension. */
  readonly fodelsear?: number;
}

/**
 * The scheme's earliest payout age for a person. For schemes that follow the lowest age for
 * inkomstpension and premiepension, that age comes from Pensionsmyndigheten's table for the
 * birth year and may be a forecast; without a birth year the scheme's fixed age is returned.
 */
export function tidigasteAlderEnligtAvtal(
  avtal: Avtal | undefined,
  fodelsear: number | undefined,
): number | null {
  if (avtal === undefined) return null;
  const regler: Tjanstepensionsavtal = TJANSTEPENSIONSAVTAL[avtal];
  const relativt = regler.tidigasteAlderRelativtAllmanPension;
  const allman = fodelsear === undefined ? null : pensionsaldrar(fodelsear);
  if (relativt === undefined || allman === null) return regler.tidigasteAlder;
  return Math.max(regler.tidigasteAlder, allman.tidigastUttag + relativt);
}

/**
 * Check a chosen start age and payout period against tax law and, if given, the scheme. An
 * empty list means nothing here stops it; the insurer's own terms can still differ.
 */
export function kontrolleraUttag(year: number, val: Uttagsval): UttagProblem[] {
  const problems: UttagProblem[] = [];
  const avtal: Tjanstepensionsavtal | undefined =
    val.avtal === undefined ? undefined : TJANSTEPENSIONSAVTAL[val.avtal];
  const tidigast = Math.max(
    yearsFigure(year, "tjanstepension.tidigaste_alder"),
    tidigasteAlderEnligtAvtal(val.avtal, val.fodelsear) ?? 0,
  );
  if (val.franAlder < tidigast) problems.push("for_tidigt");
  if (val.ar !== null) {
    const slutalder = yearsFigure(year, "tjanstepension.slutalder_for_kortare_tid");
    const slutarVidSlutalder = val.franAlder + val.ar === slutalder;
    const lagens = slutarVidSlutalder
      ? yearsFigure(year, "tjanstepension.kortaste_utbetalningstid_till_slutalder")
      : yearsFigure(year, "tjanstepension.kortaste_utbetalningstid");
    if (val.ar < lagens) {
      problems.push("for_kort_tid");
    } else if (avtal !== undefined && val.ar < avtal.kortasteTid) {
      // The law allows it (the exception for payouts that end at 65), but the scheme has its
      // own shortest period.
      problems.push(
        slutarVidSlutalder && avtal.kortareTidTillSlutalderMedVillkor
          ? "sarskilda_villkor"
          : "for_kort_tid",
      );
    }
    if (avtal?.langstaTid != null && val.ar > avtal.langstaTid) problems.push("for_lang_tid");
  }
  return problems;
}

/**
 * What reaches the occupational pension in a year from the employer, for a wage that is even
 * over the year: the lower rate on the wage up to the threshold, the higher on the part
 * between the threshold and the cap, less the administrator's fee where the scheme has one.
 *
 * Returns null when it cannot be computed here: the scheme has no premium rates, they were
 * not verified for `year`, the person is outside the ages the engine computes for, or the
 * wage is above the limit for a scheme whose cap was not read. Null does not mean that no
 * premium is paid.
 *
 * Ages are the age reached during the year and the premium is counted for the whole year.
 * The agreements count from and to a birthday month, so the first and the last year are off
 * by up to eleven months. Each band is rounded down to whole öre for the year; the agreements
 * count per month or half year, which gives the same for an even wage to within a few kronor.
 */
export function tjanstepensionspremie(
  year: number,
  avtal: Avtal,
  lonPerAr: Ore,
  alder: number,
): Traced<Ore> | null {
  const premie = TJANSTEPENSIONSAVTAL[avtal].premie;
  if (premie === undefined) return null;
  if (!premie.galler.includes(year)) return null;
  if (lonPerAr < 0) throw new RangeError("The wage cannot be negative");
  if (premie.franAlder !== null && alder < premie.franAlder) return null;
  if (premie.tillAlder !== null && alder >= premie.tillAlder) return null;
  const ibbOre = sekFigure(year, "basbelopp.inkomstbasbelopp");
  const ibb = decimalFromOre(ibbOre);
  const grans = oreFromDecimal(
    multiplyRates(rateFromDecimal(premie.gransInkomstbasbelopp), ibb),
    "floor",
  );
  const tak =
    premie.takInkomstbasbelopp === null
      ? null
      : oreFromDecimal(multiplyRates(rateFromDecimal(premie.takInkomstbasbelopp), ibb), "floor");
  if (tak === null) {
    const raknasTill = oreFromDecimal(
      multiplyRates(rateFromDecimal(PREMIE_RAKNAS_INTE_OVER_INKOMSTBASBELOPP), ibb),
      "floor",
    );
    if (lonPerAr > raknasTill) return null;
  }
  const under = minOre(lonPerAr, grans);
  const over = maxOre(subOre(tak === null ? lonPerAr : minOre(lonPerAr, tak), grans), ore(0));
  const fore = addOre(
    applyRate(under, rateFromPercent(premie.underGrans), "floor"),
    applyRate(over, rateFromPercent(premie.overGrans), "floor"),
  );
  const avgift =
    premie.formedlingsavgiftProcent === undefined
      ? ore(0)
      : applyRate(fore, rateFromPercent(premie.formedlingsavgiftProcent), "ceil");
  // A premium too small to be credited is paid out as cash and adds nothing to the pension.
  const lagstaPerHalvar =
    premie.lagstaAvgiftPerHalvarProcentAvInkomstbasbelopp === undefined
      ? null
      : applyRate(
          ibbOre,
          rateFromPercent(premie.lagstaAvgiftPerHalvarProcentAvInkomstbasbelopp),
          "floor",
        );
  const forLiten = lagstaPerHalvar !== null && fore <= addOre(lagstaPerHalvar, lagstaPerHalvar);
  const result = forLiten ? ore(0) : subOre(fore, avgift);
  return {
    result,
    trace: [
      {
        kind: "tjanstepension.premie",
        year,
        figures: ["basbelopp.inkomstbasbelopp"],
        inputs: {
          avtal: TJANSTEPENSIONSAVTAL[avtal].namn,
          lon_per_ar: lonPerAr,
          alder,
          grans_per_ar: grans,
          ...(tak === null ? {} : { tak_per_ar: tak }),
          lon_under_gransen: under,
          lon_over_gransen: over,
          procent_under_gransen: premie.underGrans,
          procent_over_gransen: premie.overGrans,
          premie_fore_avgift: fore,
          formedlingsavgift: avgift,
          for_liten_for_att_tillgodoraknas: forLiten,
          rakneantaganden:
            "an even wage over the year; the age reached during the year, counted for the whole year",
          kalla: premie.kalla.title,
          kalla_last: premie.kalla.readOn,
        },
        output: result,
      },
    ],
  };
}
