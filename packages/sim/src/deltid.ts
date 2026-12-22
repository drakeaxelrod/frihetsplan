/**
 * Working less: what a lower share of full time does, in one income year, to the pay after
 * tax, to the pension rights earned for allmän pension, and to what the employer pays in to
 * the occupational pension. Everything is from rules that are decided for the year.
 *
 * What it deliberately does not say: what the pension will be per month. That needs the
 * future indexation of the pension balance, a delningstal that is decided only for people
 * about to reach the riktålder, and the return and conversion terms of the pension companies.
 * None of those is a rule today, so the comparison stops at what is earned in the year.
 *
 * Assumptions, repeated in the trace:
 * - The wage falls in proportion to the working time and is even over the year.
 * - Pension rights are 16 and 2.5 percent of the pensionsgrundande inkomst (the wage less the
 *   allmän pensionsavgift, up to 7.5 inkomstbasbelopp), each rounded down to whole kronor
 *   (socialförsäkringsbalken 59 kap. 4 and 36 §§, 61 kap. 6 §). No pensionsgrundande inkomst
 *   is set for a wage below 42.3 percent of the prisbasbelopp (59 kap. 5 §) or for someone
 *   born 1937 or earlier (59 kap. 6 §), so those earn no rights. Pensionsgrundande belopp, for
 *   example for years with small children, are not included and can offset part of the loss.
 * - The occupational pension premium follows the agreement's two rates. Agreements that count
 *   wage during parental leave as wage (AKAP-KR § 2) are not modelled as such.
 * - Benefits that follow the wage (sick pay, parental benefit, unemployment insurance) are
 *   not in the comparison.
 */
import {
  applyRate,
  compareRates,
  inkomstskatt,
  percentFigure,
  percentTable,
  rateFromDecimal,
  rateToString,
  roundToUnit,
  ore,
  sekFigure,
  subOre,
  sumOre,
  tjanstepensionspremie,
  type Avtal,
  type Ore,
  type Rate,
  type Traced,
  type TraceStep,
  yearsFigure,
} from "@frihetsplan/rules";
import { pensionsgrundandeInkomst } from "./lonevaxling";

const ONE_KRONA = ore(100);

export interface DeltidInput {
  /** The income year whose rules are used. */
  readonly year: number;
  readonly fodelsear: number;
  /** Wage before tax per year at full time. */
  readonly lonPerArHeltid: Ore;
  /** The share of full time to compare with, above 0 and at most 1. */
  readonly andel: Rate;
  readonly kommunalSkattesats: Rate;
  readonly begravningsavgiftssats: Rate;
  readonly kyrkoavgiftssats?: Rate;
  /** The occupational pension agreement, if it is one the engine has premium rates for. */
  readonly avtal?: Avtal;
}

export interface Arbetstidsutfall {
  /** Wage before tax per year. */
  readonly lon: Ore;
  readonly skatt: Ore;
  readonly efterSkatt: Ore;
  readonly pensionsgrundandeInkomst: Ore;
  /** Pension rights for inkomstpension and premiepension earned in the year. */
  readonly pensionsratt: Ore;
  /** What the employer pays in to the occupational pension. Null when it cannot be computed. */
  readonly tjanstepensionspremie: Ore | null;
}

export interface Deltid {
  readonly heltid: Arbetstidsutfall;
  readonly deltid: Arbetstidsutfall;
  /** Full time minus the lower share, per year. */
  readonly skillnad: {
    readonly lon: Ore;
    readonly efterSkatt: Ore;
    readonly pensionsratt: Ore;
    readonly tjanstepensionspremie: Ore | null;
  };
  /**
   * True when the full-time wage is above the ceiling for pension rights, so that part of the
   * cut in wage does not lower the rights earned for allmän pension.
   */
  readonly overIntjanandetaket: boolean;
}

/**
 * Pensionsgrundande inkomst for someone who earns pension rights: zero below the lowest
 * income for which it is set, and zero for someone born too early. The lowest income and the
 * birth year are the same as for the allmän pensionsavgift, which the figures are stored for.
 */
function pgi(year: number, lonPerAr: Ore, fodelsear: number): Ore {
  if (fodelsear <= yearsFigure(year, "pensionsavgift.fodda_senast_utan_avgift")) return ore(0);
  const lagsta = applyRate(
    sekFigure(year, "basbelopp.prisbasbelopp"),
    percentFigure(year, "pensionsavgift.lagsta_inkomst_procent_av_prisbasbelopp"),
    "ceil",
  );
  if (lonPerAr < lagsta) return ore(0);
  return pensionsgrundandeInkomst(year, lonPerAr);
}

/** The two pension rights from a pensionsgrundande inkomst, each rounded down to whole kronor. */
function ratter(year: number, inkomst: Ore): { inkomstpension: Ore; premiepension: Ore } {
  const ratt = percentTable(year, "pension.pensionsratt_procent");
  const del = (namn: string) =>
    roundToUnit(applyRate(inkomst, ratt(namn), "floor"), ONE_KRONA, "floor");
  return { inkomstpension: del("inkomstpension"), premiepension: del("premiepension") };
}

/**
 * Pension rights earned in a year from a wage: inkomstpension plus premiepension. Without a
 * birth year the person is taken to be young enough to earn them.
 */
export function pensionsrattPerAr(year: number, lonPerAr: Ore, fodelsear?: number): Ore {
  const r = ratter(year, pgi(year, lonPerAr, fodelsear ?? year));
  return sumOre([r.inkomstpension, r.premiepension]);
}

export function deltid(input: DeltidInput): Traced<Deltid> {
  const { year, andel } = input;
  if (andel.numerator <= 0n || compareRates(andel, rateFromDecimal("1")) > 0) {
    throw new RangeError("The share of full time is above 0 and at most 1");
  }
  if (input.lonPerArHeltid < 0) throw new RangeError("The wage cannot be negative");
  const alder = year - input.fodelsear;
  const trace: TraceStep[] = [];

  const utfall = (lon: Ore, namn: string): Arbetstidsutfall => {
    const skatt = inkomstskatt(year, {
      fodelsear: input.fodelsear,
      arbetsinkomst: lon,
      pensionsinkomst: ore(0),
      kommunalSkattesats: input.kommunalSkattesats,
      begravningsavgiftssats: input.begravningsavgiftssats,
      ...(input.kyrkoavgiftssats === undefined ? {} : { kyrkoavgiftssats: input.kyrkoavgiftssats }),
    });
    const inkomst = pgi(year, lon, input.fodelsear);
    const delar = ratter(year, inkomst);
    const ratt = sumOre([delar.inkomstpension, delar.premiepension]);
    const premie =
      input.avtal === undefined ? null : tjanstepensionspremie(year, input.avtal, lon, alder);
    trace.push({
      kind: "deltid.arbetstid",
      year,
      figures: [
        "pensionsavgift.procent",
        "pensionsavgift.tak_inkomstbasbelopp",
        "pension.intjanandetak_inkomstbasbelopp",
        "pension.pensionsratt_procent",
        "basbelopp.inkomstbasbelopp",
      ],
      inputs: {
        arbetstid: namn,
        lon_per_ar: lon,
        skatt: skatt.result.skatt,
        lon_efter_skatt: skatt.result.efterSkatt,
        allman_pensionsavgift: skatt.result.allmanPensionsavgift,
        pensionsgrundande_inkomst: inkomst,
        pensionsratt_inkomstpension: delar.inkomstpension,
        pensionsratt_premiepension: delar.premiepension,
        pensionsratt_allman_pension: ratt,
        tjanstepensionspremie: premie?.result ?? null,
      },
      output: skatt.result.efterSkatt,
      steps: [...skatt.trace, ...(premie?.trace ?? [])],
    });
    return {
      lon,
      skatt: skatt.result.skatt,
      efterSkatt: skatt.result.efterSkatt,
      pensionsgrundandeInkomst: inkomst,
      pensionsratt: ratt,
      tjanstepensionspremie: premie?.result ?? null,
    };
  };

  const heltid = utfall(input.lonPerArHeltid, "heltid");
  const lagre = utfall(
    applyRate(input.lonPerArHeltid, andel, "floor"),
    `${rateToString(andel)} av heltid`,
  );
  const result: Deltid = {
    heltid,
    deltid: lagre,
    skillnad: {
      lon: subOre(heltid.lon, lagre.lon),
      efterSkatt: subOre(heltid.efterSkatt, lagre.efterSkatt),
      pensionsratt: subOre(heltid.pensionsratt, lagre.pensionsratt),
      tjanstepensionspremie:
        heltid.tjanstepensionspremie === null || lagre.tjanstepensionspremie === null
          ? null
          : subOre(heltid.tjanstepensionspremie, lagre.tjanstepensionspremie),
    },
    // At the ceiling, a hundred kronor more of wage (the step the avgift is counted in) adds
    // nothing to the pensionsgrundande inkomst.
    overIntjanandetaket:
      heltid.pensionsgrundandeInkomst > 0 &&
      pgi(year, sumOre([input.lonPerArHeltid, ore(100_00)]), input.fodelsear) ===
        heltid.pensionsgrundandeInkomst,
  };
  trace.push({
    kind: "deltid.skillnad",
    year,
    figures: [],
    inputs: {
      andel_av_heltid: rateToString(andel),
      mindre_lon_per_ar: result.skillnad.lon,
      mindre_efter_skatt_per_ar: result.skillnad.efterSkatt,
      mindre_pensionsratt_per_ar: result.skillnad.pensionsratt,
      mindre_tjanstepensionspremie_per_ar: result.skillnad.tjanstepensionspremie,
      ingar_inte:
        "pension per month, pensionsgrundande belopp, benefits that follow the wage, wage counted during parental leave, a wage that varies over the year, kyrkoavgift unless given",
    },
    output: result.skillnad.efterSkatt,
  });
  return { result, trace };
}
