/**
 * Income tax on earned income (wages and pension) for one person and one income year.
 *
 * Law: inkomstskattelagen (1999:1229) 1 kap. 5 §, 63 kap. (grundavdrag), 65 kap. (kommunal and
 * statlig inkomstskatt) and 67 kap. (skattereduktioner); lag (1994:1744) om allmän
 * pensionsavgift; lag (2025:986) om public service. Read 2026-12-14. The calculation follows
 * Skatteverket's technical description of the tax tables, SKV 433 (2026, utgåva 36), and is
 * tested against Skatteverket's published grundavdrag tables and tax table for 2026.
 *
 * Rounding, each from the law or SKV 433:
 * - Fastställd förvärvsinkomst: down to whole hundreds of kronor (1 kap. 5 §).
 * - Grundavdrag: the ordinary and the higher part are added unrounded, then the sum is rounded
 *   up to whole hundreds (63 kap. 2 §; SKV 433 section 6.2).
 * - Arbetsinkomst for the jobbskatteavdrag: down to whole hundreds (67 kap. 6 §).
 * - Every skattereduktion: computed with decimals, then öre dropped (67 kap. 1 §).
 * - Allmän pensionsavgift: income down to whole hundreds; the fee to the nearest hundred, and a
 *   fee ending in 50 kronor goes down (lag 1994:1744 3 §).
 * - Taxes and fees: öre dropped, each amount on its own (skatteförfarandeförordningen 22 kap.
 *   1 §; SKV 433 does it per component, which is what reproduces the tax tables).
 *
 * Readings that no source read so far settles (listed as unverified for the year):
 * - The lowest income for allmän pensionsavgift is tested against the income rounded down to
 *   hundreds.
 * - A person born on 1 January is treated like everyone else born that year.
 * - Statlig inkomstskatt needs at least the minimum underlag above the skiktgräns (SKV 433
 *   section 7.2 reads 65 kap. 2 § this way, and the tax tables agree).
 *
 * Not modelled: deductions within tjänst (travel and other costs; income here is what is left
 * after them), allmänna avdrag, income from business, sjuk- and aktivitetsersättning, other
 * pensionsgrundande benefits, sjöinkomst, people who are not resident in Sweden for the whole
 * year (including SINK), skattereduktioner set against fastighetsskatt or fastighetsavgift, and
 * all skattereduktioner that depend on choices or other income (underskott av kapital,
 * hushållsarbete, grön teknik, gåva, a-kassa, regional).
 */
import {
  multiplierFigure,
  multiplierTable,
  percentFigure,
  percentTable,
  sekFigure,
  sekTable,
  tableKeys,
  yearsFigure,
} from "./data";
import {
  addOre,
  addRates,
  compareRates,
  decimalFromOre,
  maxOre,
  minOre,
  minRate,
  multiplyRates,
  ore,
  oreFromDecimal,
  rateToString,
  roundToUnit,
  subOre,
  subtractRates,
  sumOre,
  type Ore,
  type Rate,
} from "./money";
import type { Traced, TraceStep } from "./trace";

const ONE_KRONA = ore(100);
const HUNDRED_KRONOR = ore(10_000);
const FIFTY_KRONOR = ore(5_000);
const ZERO = ore(0);

const dec = decimalFromOre;
const lte = (a: Rate, b: Rate): boolean => compareRates(a, b) <= 0;
const wholeKronorDown = (amount: Rate): Ore =>
  roundToUnit(oreFromDecimal(amount, "floor"), ONE_KRONA, "floor");

/** True if the person had reached `age` at the start of the income year. */
export function harFylltVidAretsIngang(year: number, fodelsear: number, age: number): boolean {
  // Someone born in year B turns `age` during B + age, so has reached it at the start of the
  // following year. A birthday on 1 January itself is not treated separately.
  return year - fodelsear > age;
}

/** Fastställd förvärvsinkomst: the income rounded down to whole hundreds of kronor. */
export function faststalldForvarvsinkomst(inkomst: Ore): Ore {
  return roundToUnit(inkomst, HUNDRED_KRONOR, "floor");
}

/**
 * Grundavdrag (63 kap. 3 and 3 a §§) for a fastställd förvärvsinkomst. `forhojt` is true for
 * those who get the higher grundavdrag because of their age.
 */
export function grundavdrag(year: number, ffi: Ore, forhojt: boolean): Ore {
  return grundavdragDelar(year, ffi, forhojt).avdrag;
}

interface GrundavdragDelar {
  readonly avdrag: Ore;
  /** The amount under 3 §, in öre, before rounding. */
  readonly ordinarie: Rate;
  /** The särskilda beloppet under 3 a §, in öre, before rounding; zero without it. */
  readonly sarskilt: Rate;
  /** Which row of the 3 a § table applied, if any. */
  readonly rad: string | null;
}

function grundavdragDelar(year: number, ffi: Ore, forhojt: boolean): GrundavdragDelar {
  if (ffi < 0 || ffi % HUNDRED_KRONOR !== 0) {
    throw new RangeError("Fastställd förvärvsinkomst is in whole hundreds of kronor");
  }
  const pbb = dec(sekFigure(year, "basbelopp.prisbasbelopp"));
  const inkomst = dec(ffi);
  const grans = multiplierTable(year, "grundavdrag.granser");
  const belopp = multiplierTable(year, "grundavdrag.prisbasbelopp");
  const procent = percentTable(year, "grundavdrag.procent");
  const times = (m: Rate): Rate => multiplyRates(m, pbb);

  let ordinarie: Rate;
  if (lte(inkomst, times(grans("g1")))) {
    ordinarie = times(belopp("lagst"));
  } else if (lte(inkomst, times(grans("g2")))) {
    const over = subtractRates(inkomst, times(grans("g1")));
    ordinarie = addRates(times(belopp("lagst")), multiplyRates(procent("okning"), over));
  } else if (lte(inkomst, times(grans("g3")))) {
    ordinarie = times(belopp("hogst"));
  } else if (lte(inkomst, times(grans("g4")))) {
    const over = subtractRates(inkomst, times(grans("g3")));
    ordinarie = subtractRates(times(belopp("hogst")), multiplyRates(procent("minskning"), over));
  } else {
    ordinarie = times(belopp("slut"));
  }

  let summa = ordinarie;
  let sarskilt: Rate = dec(ZERO);
  let rad: string | null = null;
  if (forhojt) {
    // The intervals of 3 a §: row n applies up to limit n; the last row has no upper limit.
    const limits = tableKeys(year, "grundavdrag.forhojt.granser");
    const rows = tableKeys(year, "grundavdrag.forhojt.prisbasbelopp");
    const fGrans = multiplierTable(year, "grundavdrag.forhojt.granser");
    const fBelopp = multiplierTable(year, "grundavdrag.forhojt.prisbasbelopp");
    const fProcent = percentTable(year, "grundavdrag.forhojt.procent");
    if (rows.length !== limits.length + 1) {
      throw new RangeError("grundavdrag.forhojt: one more row than limits is required");
    }
    const index = limits.findIndex((key) => lte(inkomst, times(fGrans(key))));
    const row = rows[index === -1 ? rows.length - 1 : index];
    if (row === undefined) throw new RangeError("grundavdrag.forhojt: no row found");
    sarskilt = addRates(times(fBelopp(row)), multiplyRates(fProcent(row), inkomst));
    rad = row;
    summa = addRates(summa, sarskilt);
  }

  const avrundat = roundToUnit(oreFromDecimal(summa, "ceil"), HUNDRED_KRONOR, "ceil");
  // 63 kap. 5 §: the grundavdrag cannot exceed the income it is deducted from.
  return { avdrag: minOre(avrundat, ffi), ordinarie, sarskilt, rad };
}

/** An exact amount in öre as kronor with decimals, for traces. */
function kronor(amount: Rate): string {
  return rateToString({ numerator: amount.numerator, scale: amount.scale + 2 });
}

/**
 * Jobbskatteavdrag before it is limited by the tax it is set against (67 kap. 7 and 8 §§).
 * `arbetsinkomst` is rounded down to whole hundreds here.
 */
export function jobbskatteavdragBeraknat(
  year: number,
  arbetsinkomst: Ore,
  avdrag: Ore,
  kommunalSkattesats: Rate,
  senior: boolean,
): Ore {
  const pbb = dec(sekFigure(year, "basbelopp.prisbasbelopp"));
  const inkomst = dec(roundToUnit(arbetsinkomst, HUNDRED_KRONOR, "floor"));
  const times = (m: Rate): Rate => multiplyRates(m, pbb);

  if (senior) {
    const grans = multiplierTable(year, "jobbskatteavdrag.senior.granser");
    const belopp = multiplierTable(year, "jobbskatteavdrag.senior.prisbasbelopp");
    const procent = percentTable(year, "jobbskatteavdrag.senior.procent");
    if (lte(inkomst, times(grans("g1")))) {
      return wholeKronorDown(multiplyRates(procent("steg1"), inkomst));
    }
    if (lte(inkomst, times(grans("g2")))) {
      return wholeKronorDown(
        addRates(times(belopp("steg2")), multiplyRates(procent("steg2"), inkomst)),
      );
    }
    return wholeKronorDown(times(belopp("tak")));
  }

  const grans = multiplierTable(year, "jobbskatteavdrag.granser");
  const belopp = multiplierTable(year, "jobbskatteavdrag.prisbasbelopp");
  const procent = percentTable(year, "jobbskatteavdrag.procent");
  let underlag: Rate;
  if (lte(inkomst, times(grans("g1")))) {
    underlag = inkomst;
  } else if (lte(inkomst, times(grans("g2")))) {
    const mellan = subtractRates(inkomst, times(grans("g1")));
    underlag = addRates(times(belopp("steg2")), multiplyRates(procent("steg2"), mellan));
  } else if (lte(inkomst, times(grans("g3")))) {
    const mellan = subtractRates(inkomst, times(grans("g2")));
    underlag = addRates(times(belopp("steg3")), multiplyRates(procent("steg3"), mellan));
  } else {
    underlag = times(belopp("tak"));
  }
  const skillnad = subtractRates(underlag, dec(avdrag));
  if (skillnad.numerator <= 0n) return ZERO;
  return wholeKronorDown(multiplyRates(skillnad, kommunalSkattesats));
}

/**
 * Allmän pensionsavgift on earned income that is not pension (lag 1994:1744 2-4 §§), for
 * someone born late enough to pay it.
 */
export function allmanPensionsavgift(year: number, arbetsinkomst: Ore): Ore {
  const inkomst = dec(roundToUnit(arbetsinkomst, HUNDRED_KRONOR, "floor"));
  const pbb = dec(sekFigure(year, "basbelopp.prisbasbelopp"));
  const ibb = dec(sekFigure(year, "basbelopp.inkomstbasbelopp"));
  const lagsta = multiplyRates(
    percentFigure(year, "pensionsavgift.lagsta_inkomst_procent_av_prisbasbelopp"),
    pbb,
  );
  if (compareRates(inkomst, lagsta) < 0) return ZERO;
  const tak = multiplyRates(multiplierFigure(year, "pensionsavgift.tak_inkomstbasbelopp"), ibb);
  const avgift = multiplyRates(
    percentFigure(year, "pensionsavgift.procent"),
    minRate(inkomst, tak),
  );
  // To the nearest hundred kronor; exactly 50 goes down.
  const nedre = roundToUnit(oreFromDecimal(avgift, "floor"), HUNDRED_KRONOR, "floor");
  const rest = subtractRates(avgift, dec(nedre));
  return compareRates(rest, dec(FIFTY_KRONOR)) > 0 ? addOre(nedre, HUNDRED_KRONOR) : nedre;
}

/** Skattereduktion för förvärvsinkomst before it is limited by the tax (67 kap. 46-47 §§). */
export function skattereduktionForvarvsinkomstBeraknad(year: number, bfi: Ore): Ore {
  const grans = sekTable(year, "skattereduktion_forvarvsinkomst.granser");
  const hogst = sekFigure(year, "skattereduktion_forvarvsinkomst.hogst");
  if (bfi <= grans("nedre")) return ZERO;
  if (bfi >= grans("ovre")) return hogst;
  const procent = percentFigure(year, "skattereduktion_forvarvsinkomst.procent");
  return wholeKronorDown(multiplyRates(procent, dec(subOre(bfi, grans("nedre")))));
}

export interface InkomstskattInput {
  /** Year of birth; decides the higher grundavdrag and which jobbskatteavdrag applies. */
  readonly fodelsear: number;
  /** Wages and similar income from work during the year, before tax. */
  readonly arbetsinkomst: Ore;
  /** Pension paid out during the year, before tax (state, occupational and private). */
  readonly pensionsinkomst: Ore;
  /** Kommun plus region tax rate, without begravningsavgift and kyrkoavgift. */
  readonly kommunalSkattesats: Rate;
  /** Begravningsavgift rate where the person is registered. */
  readonly begravningsavgiftssats: Rate;
  /** Kyrkoavgift or fee to another trossamfund, if the person pays one. */
  readonly kyrkoavgiftssats?: Rate;
}

export interface Inkomstskatt {
  readonly faststalldForvarvsinkomst: Ore;
  readonly grundavdrag: Ore;
  readonly beskattningsbarForvarvsinkomst: Ore;
  readonly kommunalInkomstskatt: Ore;
  readonly statligInkomstskatt: Ore;
  readonly allmanPensionsavgift: Ore;
  readonly skattereduktionPensionsavgift: Ore;
  readonly jobbskatteavdrag: Ore;
  readonly skattereduktionForvarvsinkomst: Ore;
  readonly begravningsavgift: Ore;
  readonly kyrkoavgift: Ore;
  readonly publicServiceAvgift: Ore;
  /** Everything above added up: taxes and fees minus skattereduktioner. */
  readonly skatt: Ore;
  /** Income minus `skatt`. */
  readonly efterSkatt: Ore;
}

/** The begravningsavgift rate for the year: "ovriga", or one of the municipalities listed. */
export function begravningsavgiftssats(year: number, kommun = "ovriga"): Rate {
  return percentTable(year, "begravningsavgift.procent")(kommun);
}

export function inkomstskatt(year: number, input: InkomstskattInput): Traced<Inkomstskatt> {
  if (input.arbetsinkomst < 0 || input.pensionsinkomst < 0) {
    throw new RangeError("Income cannot be negative");
  }
  const steps: TraceStep[] = [];
  const step = (
    kind: string,
    figures: string[],
    inputs: TraceStep["inputs"],
    output: Ore,
  ): void => {
    steps.push({ kind, year, figures, inputs, output });
  };
  const KI = input.kommunalSkattesats;
  const inkomst = addOre(input.arbetsinkomst, input.pensionsinkomst);

  const ffi = faststalldForvarvsinkomst(inkomst);
  step(
    "inkomstskatt.faststalld_forvarvsinkomst",
    [],
    { inkomst, avrundning: "down to 100 kr" },
    ffi,
  );

  const forhojt = harFylltVidAretsIngang(
    year,
    input.fodelsear,
    yearsFigure(year, "grundavdrag.forhojt.alder"),
  );
  const gaDelar = grundavdragDelar(year, ffi, forhojt);
  const ga = gaDelar.avdrag;
  step(
    "inkomstskatt.grundavdrag",
    [
      "basbelopp.prisbasbelopp",
      "grundavdrag.granser",
      "grundavdrag.prisbasbelopp",
      "grundavdrag.procent",
      "grundavdrag.forhojt.alder",
      ...(forhojt
        ? [
            "grundavdrag.forhojt.granser",
            "grundavdrag.forhojt.prisbasbelopp",
            "grundavdrag.forhojt.procent",
          ]
        : []),
    ],
    {
      faststalld_forvarvsinkomst: ffi,
      forhojt,
      fodelsear: input.fodelsear,
      ordinarie_kronor: kronor(gaDelar.ordinarie),
      sarskilt_belopp_kronor: kronor(gaDelar.sarskilt),
      sarskilt_belopp_rad: gaDelar.rad,
      avrundning: "sum up to 100 kr, at most the income",
    },
    ga,
  );

  const bfi = subOre(ffi, ga);
  step(
    "inkomstskatt.beskattningsbar_forvarvsinkomst",
    [],
    { faststalld: ffi, grundavdrag: ga },
    bfi,
  );

  const kommunal = wholeKronorDown(multiplyRates(KI, dec(bfi)));
  step(
    "inkomstskatt.kommunal",
    [],
    { beskattningsbar: bfi, skattesats: rateToString(KI) },
    kommunal,
  );

  const skiktgrans = sekFigure(year, "inkomstskatt.skiktgrans");
  const over = maxOre(subOre(bfi, skiktgrans), ZERO);
  const statlig =
    over >= sekFigure(year, "inkomstskatt.statlig_minsta_underlag")
      ? wholeKronorDown(
          multiplyRates(percentFigure(year, "inkomstskatt.statlig_skattesats"), dec(over)),
        )
      : ZERO;
  step(
    "inkomstskatt.statlig",
    [
      "inkomstskatt.skiktgrans",
      "inkomstskatt.statlig_skattesats",
      "inkomstskatt.statlig_minsta_underlag",
    ],
    { beskattningsbar: bfi, skiktgrans, over_skiktgrans: over },
    statlig,
  );

  const betalarPensionsavgift =
    input.fodelsear > yearsFigure(year, "pensionsavgift.fodda_senast_utan_avgift");
  const pensionsavgift = betalarPensionsavgift
    ? allmanPensionsavgift(year, input.arbetsinkomst)
    : ZERO;
  step(
    "inkomstskatt.allman_pensionsavgift",
    [
      "pensionsavgift.fodda_senast_utan_avgift",
      "pensionsavgift.procent",
      "pensionsavgift.tak_inkomstbasbelopp",
      "pensionsavgift.lagsta_inkomst_procent_av_prisbasbelopp",
      "basbelopp.inkomstbasbelopp",
      "basbelopp.prisbasbelopp",
    ],
    {
      arbetsinkomst: input.arbetsinkomst,
      underlag: roundToUnit(input.arbetsinkomst, HUNDRED_KRONOR, "floor"),
      betalar_avgift: betalarPensionsavgift,
      avrundning: "income down to 100 kr; fee to nearest 100 kr, 50 goes down",
    },
    pensionsavgift,
  );

  // Skattereduktioner in the order of 67 kap. 2 §. The one for pensionsavgift is set against
  // kommunal and statlig tax, kommunal first (SKV 433's example); the following two only
  // against what is left of the kommunal tax.
  const redPensionsavgift = minOre(pensionsavgift, addOre(kommunal, statlig));
  let kommunalKvar = subOre(kommunal, minOre(redPensionsavgift, kommunal));
  step(
    "inkomstskatt.skattereduktion_pensionsavgift",
    [],
    { pensionsavgift, kommunal, statlig, kommunal_kvar: kommunalKvar },
    redPensionsavgift,
  );

  const senior = harFylltVidAretsIngang(
    year,
    input.fodelsear,
    yearsFigure(year, "jobbskatteavdrag.senior.alder"),
  );
  const jsaBeraknat = jobbskatteavdragBeraknat(year, input.arbetsinkomst, ga, KI, senior);
  const kommunalKvarForeJobbskatteavdrag = kommunalKvar;
  const jsa = minOre(jsaBeraknat, kommunalKvar);
  kommunalKvar = subOre(kommunalKvar, jsa);
  step(
    "inkomstskatt.jobbskatteavdrag",
    senior
      ? [
          "jobbskatteavdrag.senior.alder",
          "jobbskatteavdrag.senior.granser",
          "jobbskatteavdrag.senior.prisbasbelopp",
          "jobbskatteavdrag.senior.procent",
          "basbelopp.prisbasbelopp",
        ]
      : [
          "jobbskatteavdrag.senior.alder",
          "jobbskatteavdrag.granser",
          "jobbskatteavdrag.prisbasbelopp",
          "jobbskatteavdrag.procent",
          "basbelopp.prisbasbelopp",
        ],
    {
      arbetsinkomst: input.arbetsinkomst,
      grundavdrag: ga,
      skattesats: rateToString(KI),
      senior,
      arbetsinkomst_avrundad: roundToUnit(input.arbetsinkomst, HUNDRED_KRONOR, "floor"),
      beraknat: jsaBeraknat,
      kommunal_skatt_kvar_fore: kommunalKvarForeJobbskatteavdrag,
      avrundning: "income down to 100 kr; reduction down to whole kronor",
    },
    jsa,
  );

  const redForvarvBeraknad = skattereduktionForvarvsinkomstBeraknad(year, bfi);
  const redForvarv = minOre(redForvarvBeraknad, kommunalKvar);
  step(
    "inkomstskatt.skattereduktion_forvarvsinkomst",
    [
      "skattereduktion_forvarvsinkomst.granser",
      "skattereduktion_forvarvsinkomst.procent",
      "skattereduktion_forvarvsinkomst.hogst",
    ],
    { beskattningsbar: bfi, beraknad: redForvarvBeraknad, kommunal_skatt_kvar_fore: kommunalKvar },
    redForvarv,
  );

  const begravning = wholeKronorDown(multiplyRates(input.begravningsavgiftssats, dec(bfi)));
  step(
    "inkomstskatt.begravningsavgift",
    [],
    { beskattningsbar: bfi, avgiftssats: rateToString(input.begravningsavgiftssats) },
    begravning,
  );

  const kyrko =
    input.kyrkoavgiftssats === undefined
      ? ZERO
      : wholeKronorDown(multiplyRates(input.kyrkoavgiftssats, dec(bfi)));
  if (input.kyrkoavgiftssats !== undefined) {
    step(
      "inkomstskatt.kyrkoavgift",
      [],
      { beskattningsbar: bfi, avgiftssats: rateToString(input.kyrkoavgiftssats) },
      kyrko,
    );
  }

  const psTak = multiplyRates(
    multiplierFigure(year, "public_service.tak_inkomstbasbelopp"),
    dec(sekFigure(year, "basbelopp.inkomstbasbelopp")),
  );
  const betalarPublicService = harFylltVidAretsIngang(
    year,
    input.fodelsear,
    yearsFigure(year, "public_service.alder"),
  );
  const publicService = betalarPublicService
    ? wholeKronorDown(
        multiplyRates(percentFigure(year, "public_service.procent"), minRate(dec(bfi), psTak)),
      )
    : ZERO;
  step(
    "inkomstskatt.public_service_avgift",
    [
      "public_service.alder",
      "public_service.procent",
      "public_service.tak_inkomstbasbelopp",
      "basbelopp.inkomstbasbelopp",
    ],
    { beskattningsbar: bfi, betalar_avgift: betalarPublicService },
    publicService,
  );

  const skatt = subOre(
    sumOre([kommunal, statlig, pensionsavgift, begravning, kyrko, publicService]),
    sumOre([redPensionsavgift, jsa, redForvarv]),
  );
  const efterSkatt = subOre(inkomst, skatt);
  step("inkomstskatt.skatt", [], { inkomst, efter_skatt: efterSkatt }, skatt);

  return {
    result: {
      faststalldForvarvsinkomst: ffi,
      grundavdrag: ga,
      beskattningsbarForvarvsinkomst: bfi,
      kommunalInkomstskatt: kommunal,
      statligInkomstskatt: statlig,
      allmanPensionsavgift: pensionsavgift,
      skattereduktionPensionsavgift: redPensionsavgift,
      jobbskatteavdrag: jsa,
      skattereduktionForvarvsinkomst: redForvarv,
      begravningsavgift: begravning,
      kyrkoavgift: kyrko,
      publicServiceAvgift: publicService,
      skatt,
      efterSkatt,
    },
    trace: steps,
  };
}
