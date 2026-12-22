/**
 * Löneväxling or ISK: what the same reduction in take-home pay gives as money to live on later,
 * if it goes into occupational pension through löneväxling or is taken as salary and saved in
 * an ISK. Everything is in today's money with one rules year held constant (ADR 0009).
 *
 * The two ways are made comparable by letting them cost the same now: the ISK way saves exactly
 * the after-tax salary that the löneväxling way gives up.
 *
 * How it is computed (each point is an assumption, repeated in the trace):
 * - Premium: the exchanged amount times one plus the employer's top-up. `kostnadsneutralPremie`
 *   gives the premium that costs the employer the same as the salary would have.
 * - Growth: both savings earn the real return minus their yearly fee. Pension capital also
 *   loses the avkastningsskatt, taken as the tax rate times the assumed statslåneränta, on the
 *   whole capital each year. The ISK pays its tax as the rules engine computes it, on top of the
 *   other ISK and kapitalförsäkring savings the person says they have.
 * - Contributions are made at the end of each working year. Payout is a level yearly amount,
 *   the first at the start of the first payout year (`annuitetPerAr`), for both ways. ISK tax
 *   during the payout years comes out of the account, so its last payments can be smaller.
 * - Pension payout is taxed as income on top of the person's other pensions that year. ISK
 *   withdrawals are not taxed.
 * - Ages are the age the person reaches during the year, as in the projection.
 * - Lost state pension rights are reported beside the comparison, not valued in kronor of
 *   pension, so the difference is named "before state pension". Effects on the occupational
 *   pension premium, on sick pay from the employer and on sickness benefits are not in the
 *   comparison either; the trace lists them.
 * - People for whom the employer does not pay full arbetsgivaravgifter are not computed.
 */
import {
  addOre,
  addRates,
  allmanPensionsavgift,
  applyRate,
  decimalFromOre,
  inkomstskatt,
  iskSkatt,
  kontrolleraUttag,
  maxRate,
  minOre,
  multiplierFigure,
  multiplyDivideOre,
  multiplyRates,
  ore,
  oreFromDecimal,
  percentFigure,
  percentTable,
  rateFromDecimal,
  rateToString,
  roundToUnit,
  sekFigure,
  subOre,
  subtractRates,
  sumOre,
  type Ore,
  type Rate,
  type Traced,
  type TraceStep,
  yearsFigure,
} from "@frihetsplan/rules";
import type { Pension } from "./projektion";
import { annuitetPerAr } from "./uttagstid";

const ZERO = ore(0);
const ONE = rateFromDecimal("1");
const MONTHS = 12;
const ONE_KRONA = ore(100);

/**
 * The premium that costs the employer the same as paying `belopp` as salary, for an employee
 * on whom the employer pays full arbetsgivaravgifter (not those who had reached the age in
 * arbetsgivaravgift.alder_utan_full_avgift at the start of the year).
 */
export function kostnadsneutralPremie(year: number, belopp: Ore): Ore {
  const arbetsgivaravgift = addRates(
    percentFigure(year, "arbetsgivaravgift.arbetsgivaravgifter_procent"),
    percentFigure(year, "arbetsgivaravgift.allman_loneavgift_procent"),
  );
  const loneskatt = percentFigure(year, "sarskild_loneskatt.pensionskostnader_procent");
  // belopp * (1 + arbetsgivaravgift) / (1 + löneskatt), in whole numbers on one scale.
  const scale = Math.max(arbetsgivaravgift.scale, loneskatt.scale);
  const lift = (rate: Rate): number =>
    Number(addRates(ONE, rate).numerator * 10n ** BigInt(scale - addRates(ONE, rate).scale));
  return multiplyDivideOre(belopp, lift(arbetsgivaravgift), lift(loneskatt), "floor");
}

export interface LonevaxlingInput {
  readonly regelAr: number;
  /** Salary before tax per month, before any löneväxling. */
  readonly lonPerManad: Ore;
  /** Salary exchanged per month. */
  readonly vaxlingPerManad: Ore;
  /** What the employer pays into the pension per month for that. See `kostnadsneutralPremie`. */
  readonly premiePerManad: Ore;
  /** The age the person reaches during the first year. */
  readonly alderNu: number;
  /** Exchanges and saves through the year before reaching this age. */
  readonly sparaTillAlder: number;
  /** Payout starts the year of this age and lasts `utbetalningsar` years. */
  readonly uttagFranAlder: number;
  readonly utbetalningsar: number;
  /** The person's other pensions, before tax, each with the ages it is paid. */
  readonly ovrigaPensioner: readonly Pension[];
  /** Real return per year before fees and tax. */
  readonly realAvkastning: Rate;
  /** Yearly fee as a share of the capital, for each way of saving. */
  readonly avgiftPension: Rate;
  readonly avgiftIsk: Rate;
  /** The statslåneränta assumed for avkastningsskatt on pension capital. */
  readonly statslanerantaForAvkastningsskatt: Rate;
  /**
   * Other ISK, kapitalförsäkring and PEPP savings, which use the skattefria grundnivån first.
   * Held at this amount for all years.
   */
  readonly annatIskSparande: Ore;
  readonly kommunalSkattesats: Rate;
  readonly begravningsavgiftssats: Rate;
  readonly kyrkoavgiftssats?: Rate;
}

export interface Sparvag {
  /** Capital when the payout starts. */
  readonly kapitalVidUttag: Ore;
  /** Paid out each payout year, before tax. */
  readonly utbetaltPerAr: readonly Ore[];
  /** What the person gets to live on each payout year. */
  readonly efterSkattPerAr: readonly Ore[];
  readonly summaUtbetalt: Ore;
  /** Tax on the payouts: income tax for the pension, zero for the ISK. */
  readonly summaSkattVidUttag: Ore;
  readonly summaEfterSkatt: Ore;
}

export interface Lonevaxling {
  /** After-tax salary given up per year: what both ways cost now. */
  readonly nettolonMinskningPerAr: Ore;
  readonly premiePerAr: Ore;
  readonly pension: Sparvag;
  readonly isk: Sparvag;
  /**
   * Pension minus ISK, in money to live on over the payout years. Negative favours the ISK.
   * It does not include any state pension lost; always show it with `allmanPensionPaverkas`.
   */
  readonly skillnadForeAllmanPension: Ore;
  /** True if the exchange lowers the pensionsgrundande inkomst, and so the state pension. */
  readonly allmanPensionPaverkas: boolean;
  /** State pension rights lost per year. Zero when the salary stays above the ceiling. */
  readonly forloradPensionsrattPerAr: Ore;
  readonly lonEfterVaxlingPerManad: Ore;
  /** True if the salary after the exchange is below the cap for sickness benefit. */
  readonly sjukpenningPaverkas: boolean;
}

function efterSkatt(input: LonevaxlingInput, alder: number, lon: Ore, pension: Ore): Ore {
  return inkomstskatt(input.regelAr, {
    fodelsear: input.regelAr - alder,
    arbetsinkomst: lon,
    pensionsinkomst: pension,
    kommunalSkattesats: input.kommunalSkattesats,
    begravningsavgiftssats: input.begravningsavgiftssats,
    ...(input.kyrkoavgiftssats === undefined ? {} : { kyrkoavgiftssats: input.kyrkoavgiftssats }),
  }).result.efterSkatt;
}

/** Pensionsgrundande inkomst for a yearly salary: salary minus the avgift, up to the cap. */
export function pensionsgrundandeInkomst(year: number, lonPerAr: Ore): Ore {
  const tak = oreFromDecimal(
    multiplyRates(
      multiplierFigure(year, "pension.intjanandetak_inkomstbasbelopp"),
      decimalFromOre(sekFigure(year, "basbelopp.inkomstbasbelopp")),
    ),
    "floor",
  );
  return minOre(subOre(lonPerAr, allmanPensionsavgift(year, lonPerAr)), tak);
}

function isOwnIskTax(year: number, annat: Ore, eget: Ore): Ore {
  const skatt = (kapital: Ore): Ore =>
    iskSkatt(year, {
      konton: [{ kvartalsvarden: [kapital, kapital, kapital, kapital], insattningar: ZERO }],
      kfUnderlag: ZERO,
    }).result.skatt;
  return subOre(skatt(addOre(annat, eget)), skatt(annat));
}

function check(input: LonevaxlingInput): void {
  const year = input.regelAr;
  const ages = [input.alderNu, input.sparaTillAlder, input.uttagFranAlder, input.utbetalningsar];
  if (!ages.every(Number.isInteger)) {
    throw new RangeError("Ages and the payout period must be whole numbers");
  }
  if (input.sparaTillAlder <= input.alderNu || input.uttagFranAlder < input.sparaTillAlder) {
    throw new RangeError(
      "Saving must last at least a year, and payout cannot start before it ends",
    );
  }
  if (input.vaxlingPerManad <= 0 || input.vaxlingPerManad >= input.lonPerManad) {
    throw new RangeError("The exchanged amount must be above zero and below the salary");
  }
  if (input.premiePerManad <= 0 || input.annatIskSparande < 0) {
    throw new RangeError("The premium must be above zero and other savings cannot be negative");
  }
  if (input.avgiftPension.numerator < 0n || input.avgiftIsk.numerator < 0n) {
    throw new RangeError("Fees cannot be negative");
  }
  // The employer pays full arbetsgivaravgifter only for those who had not reached this age at
  // the start of the year, which is the year they reach it at the latest.
  const utanFullAvgift = yearsFigure(year, "arbetsgivaravgift.alder_utan_full_avgift");
  if (input.sparaTillAlder - 1 > utanFullAvgift) {
    throw new RangeError(
      `Löneväxling after the year the person reaches ${String(utanFullAvgift)} is not computed: ` +
        "the employer's fees are different then",
    );
  }
  const problem = kontrolleraUttag(year, {
    franAlder: input.uttagFranAlder,
    ar: input.utbetalningsar,
  });
  if (problem.length > 0) {
    throw new RangeError(`The payout is not allowed by tax law: ${problem.join(", ")}`);
  }
}

export function lonevaxling(input: LonevaxlingInput): Traced<Lonevaxling> {
  check(input);
  const year = input.regelAr;
  const perAr = (m: Ore): Ore => multiplyDivideOre(m, MONTHS, 1, "floor");
  const lonFore = perAr(input.lonPerManad);
  const lonEfter = perAr(subOre(input.lonPerManad, input.vaxlingPerManad));
  const premiePerAr = perAr(input.premiePerManad);

  // What the exchange costs in take-home pay, at the person's age in the first year.
  const nettoFore = efterSkatt(input, input.alderNu, lonFore, ZERO);
  const nettoEfter = efterSkatt(input, input.alderNu, lonEfter, ZERO);
  const nettolonMinskningPerAr = subOre(nettoFore, nettoEfter);

  // Yearly growth.
  const avkastningsskatt = multiplyRates(
    percentFigure(year, "pensionsforsakring.avkastningsskatt.skattesats"),
    maxRate(
      input.statslanerantaForAvkastningsskatt,
      percentFigure(year, "pensionsforsakring.avkastningsskatt.golv"),
    ),
  );
  const nettoPension = subtractRates(
    subtractRates(input.realAvkastning, input.avgiftPension),
    avkastningsskatt,
  );
  const nettoIsk = subtractRates(input.realAvkastning, input.avgiftIsk);
  const tillvaxtPension = addRates(ONE, nettoPension);
  const tillvaxtIsk = addRates(ONE, nettoIsk);
  if (tillvaxtPension.numerator <= 0n || tillvaxtIsk.numerator <= 0n) {
    throw new RangeError("Return minus fees and tax cannot be -100 % or lower");
  }

  let pensionKapital: Ore = ZERO;
  let iskKapital: Ore = ZERO;
  const afterIskTax = (kapital: Ore): Ore =>
    subOre(kapital, minOre(isOwnIskTax(year, input.annatIskSparande, kapital), kapital));

  // Saving years, then any years between the last saving year and the first payout year.
  for (let alder = input.alderNu; alder < input.uttagFranAlder; alder += 1) {
    const sparar = alder < input.sparaTillAlder;
    pensionKapital = addOre(
      applyRate(pensionKapital, tillvaxtPension, "floor"),
      sparar ? premiePerAr : ZERO,
    );
    iskKapital = addOre(
      applyRate(afterIskTax(iskKapital), tillvaxtIsk, "floor"),
      sparar ? nettolonMinskningPerAr : ZERO,
    );
  }
  const pensionVidUttag = pensionKapital;
  const iskVidUttag = iskKapital;

  // Payout years: a level amount for each way, the first at the start of the first year.
  const n = input.utbetalningsar;
  const pensionBelopp = annuitetPerAr(pensionVidUttag, n, nettoPension);
  const iskBelopp = annuitetPerAr(iskVidUttag, n, nettoIsk);
  const pensionUtbetalt: Ore[] = [];
  const pensionNetto: Ore[] = [];
  const iskUtbetalt: Ore[] = [];
  for (let i = 0; i < n; i += 1) {
    const alder = input.uttagFranAlder + i;
    const ovrig = sumOre(
      input.ovrigaPensioner
        .filter((p) => alder >= p.franAlder && (p.tillAlder === undefined || alder < p.tillAlder))
        .map((p) => p.beloppPerAr),
    );
    const med = efterSkatt(input, alder, ZERO, addOre(ovrig, pensionBelopp));
    const utan = efterSkatt(input, alder, ZERO, ovrig);
    pensionUtbetalt.push(pensionBelopp);
    pensionNetto.push(subOre(med, utan));

    // The ISK pays its tax from the account first, so the level amount may not be there in
    // the last years.
    const efterSkattIsk = afterIskTax(iskKapital);
    const ut = minOre(iskBelopp, efterSkattIsk);
    iskKapital = applyRate(subOre(efterSkattIsk, ut), tillvaxtIsk, "floor");
    iskUtbetalt.push(ut);
  }

  const pension: Sparvag = {
    kapitalVidUttag: pensionVidUttag,
    utbetaltPerAr: pensionUtbetalt,
    efterSkattPerAr: pensionNetto,
    summaUtbetalt: sumOre(pensionUtbetalt),
    summaSkattVidUttag: subOre(sumOre(pensionUtbetalt), sumOre(pensionNetto)),
    summaEfterSkatt: sumOre(pensionNetto),
  };
  const isk: Sparvag = {
    kapitalVidUttag: iskVidUttag,
    utbetaltPerAr: iskUtbetalt,
    efterSkattPerAr: iskUtbetalt,
    summaUtbetalt: sumOre(iskUtbetalt),
    summaSkattVidUttag: ZERO,
    summaEfterSkatt: sumOre(iskUtbetalt),
  };

  // Side effects on state pension and sickness benefit. Each pensionsrätt is rounded down to
  // whole kronor (socialförsäkringsbalken 61 kap. 6 §).
  const ratt = percentTable(year, "pension.pensionsratt_procent");
  const pgiFore = pensionsgrundandeInkomst(year, lonFore);
  const pgiEfter = pensionsgrundandeInkomst(year, lonEfter);
  const rattFor = (pgi: Ore): Ore =>
    sumOre(
      ["inkomstpension", "premiepension"].map((del) =>
        roundToUnit(applyRate(pgi, ratt(del), "floor"), ONE_KRONA, "floor"),
      ),
    );
  const forloradPensionsrattPerAr = subOre(rattFor(pgiFore), rattFor(pgiEfter));
  const sgiTak = oreFromDecimal(
    multiplyRates(
      multiplierFigure(year, "sgi.tak_prisbasbelopp"),
      decimalFromOre(sekFigure(year, "basbelopp.prisbasbelopp")),
    ),
    "floor",
  );

  const result: Lonevaxling = {
    nettolonMinskningPerAr,
    premiePerAr,
    pension,
    isk,
    skillnadForeAllmanPension: subOre(pension.summaEfterSkatt, isk.summaEfterSkatt),
    allmanPensionPaverkas: pgiEfter < pgiFore,
    forloradPensionsrattPerAr,
    lonEfterVaxlingPerManad: subOre(input.lonPerManad, input.vaxlingPerManad),
    sjukpenningPaverkas: lonEfter < sgiTak,
  };

  const step = (
    kind: string,
    figures: string[],
    inputs: TraceStep["inputs"],
    output: Ore,
  ): TraceStep => ({ kind, year, figures, inputs, output });
  const first = <T>(list: readonly T[]): T | null => list[0] ?? null;
  const trace: TraceStep[] = [
    step(
      "lonevaxling.nettolon",
      ["grundavdrag.prisbasbelopp", "jobbskatteavdrag.procent", "inkomstskatt.skiktgrans"],
      {
        alder: input.alderNu,
        lon_fore_per_ar: lonFore,
        lon_efter_per_ar: lonEfter,
        netto_fore: nettoFore,
        netto_efter: nettoEfter,
      },
      nettolonMinskningPerAr,
    ),
    step(
      "lonevaxling.pensionskapital",
      [
        "pensionsforsakring.avkastningsskatt.skattesats",
        "pensionsforsakring.avkastningsskatt.golv",
        "arbetsgivaravgift.alder_utan_full_avgift",
      ],
      {
        premie_per_ar: premiePerAr,
        real_avkastning: rateToString(input.realAvkastning),
        avgift: rateToString(input.avgiftPension),
        statslaneranta_antagen: rateToString(input.statslanerantaForAvkastningsskatt),
        avkastningsskatt_andel_av_kapital: rateToString(avkastningsskatt),
        spararar: input.sparaTillAlder - input.alderNu,
        uttag_fran_alder: input.uttagFranAlder,
      },
      pensionVidUttag,
    ),
    step(
      "lonevaxling.pension_efter_skatt",
      [
        "tjanstepension.tidigaste_alder",
        "tjanstepension.kortaste_utbetalningstid",
        "grundavdrag.forhojt.alder",
      ],
      {
        utbetalningsar: n,
        belopp_per_ar_fore_skatt: pensionBelopp,
        forsta_aret_efter_skatt: first(pensionNetto),
        summa_utbetalt: pension.summaUtbetalt,
        skatt_pa_utbetalningarna: pension.summaSkattVidUttag,
        metod: "level yearly amount; taxed each year on top of the other pensions paid that year",
      },
      pension.summaEfterSkatt,
    ),
    step(
      "lonevaxling.iskkapital",
      ["isk.skattefri_grundniva", "statslaneranta.november_aret_fore", "kapital.skattesats"],
      {
        insattning_per_ar: nettolonMinskningPerAr,
        real_avkastning: rateToString(input.realAvkastning),
        avgift: rateToString(input.avgiftIsk),
        annat_isk_sparande: input.annatIskSparande,
        isk_skatt_text: "from the rules engine each year, on top of the other savings",
      },
      iskVidUttag,
    ),
    step(
      "lonevaxling.isk_efter_skatt",
      [],
      {
        utbetalningsar: n,
        belopp_per_ar: iskBelopp,
        summa_utbetalt: isk.summaUtbetalt,
        metod: "level yearly amount; ISK tax is paid from the account first",
      },
      isk.summaEfterSkatt,
    ),
    step(
      "lonevaxling.allman_pension",
      [
        "pension.intjanandetak_inkomstbasbelopp",
        "pension.pensionsratt_procent",
        "pensionsavgift.procent",
        "basbelopp.inkomstbasbelopp",
      ],
      {
        lon_efter_vaxling_per_manad: result.lonEfterVaxlingPerManad,
        pensionsgrundande_inkomst_fore: pgiFore,
        pensionsgrundande_inkomst_efter: pgiEfter,
      },
      forloradPensionsrattPerAr,
    ),
    step(
      "lonevaxling.skillnad",
      ["sgi.tak_prisbasbelopp", "basbelopp.prisbasbelopp"],
      {
        pension_efter_skatt: pension.summaEfterSkatt,
        isk_efter_skatt: isk.summaEfterSkatt,
        allman_pension_paverkas: result.allmanPensionPaverkas,
        sjukpenning_paverkas: result.sjukpenningPaverkas,
        inte_med:
          "lost state pension; the employer's ordinary pension premium and sick pay on the lower salary; sickness and parental benefit; that pension capital is locked",
        penningvarde: "today's money",
        regler: `income year ${String(year)}, held constant`,
      },
      result.skillnadForeAllmanPension,
    ),
  ];
  return { result, trace };
}
