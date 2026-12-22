/**
 * Year-by-year projection of one person's plan: work until an age, then live on savings and
 * the pensions that have started. See docs/decisions/0009-projections-in-todays-money.md.
 *
 * Everything is in today's money. Every year is taxed with the rules of `regelAr`. Ages are the
 * age the person reaches during the year.
 *
 * Savings can be in three kinds of account: ISK, kapitalförsäkring (a Swedish one, where the
 * insurer pays the tax and charges the policy) and an ordinary account holding funds, where a
 * gain is taxed when units are sold.
 *
 * How one year works (each of these is an assumption, and the trace repeats them):
 * 1. If the plan has a fall in the markets for this year, every account loses that share first.
 * 2. Income is the wage while working and the pensions that have started; it is taxed by the
 *    rules engine.
 * 3. Tax on the savings is computed on the opening values plus the year's planned deposit,
 *    which the law counts in the tax base of an ISK (in full) and of a kapitalförsäkring (at
 *    half, as a deposit in the second half of the year). The kapitalförsäkring pays its
 *    avkastningsskatt out of itself. The schablonintäkter of the ISK and of the funds in the
 *    ordinary account are capital income, less the deduction for the skattefria grundnivån,
 *    which the ISK and the kapitalförsäkring share. A part of the deduction that these incomes
 *    do not use up is set against gains realised the same year, and what then remains gives a
 *    skattereduktion against the income tax (inkomstskattelagen 67 kap. 10 §).
 * 4. What has to come out of the savings is that capital tax plus, after stopping work, what the
 *    income after tax does not cover of `utgifterPerAr`. Money that is to be paid in the same
 *    year is used first. The rest is taken at the start of the year from the accounts in
 *    `uttagsordning`. Selling from the ordinary account realises its share of the gain, which
 *    is taxed at the capital tax rate; enough is sold to cover that tax too.
 * 5. What is left grows by the real return minus the yearly fee.
 * 6. At the end of the year the savings from work, or pension that was not needed, are paid in
 *    to `sparaI`, together with the skattereduktion if there was one.
 * A year in which the accounts cannot cover what has to come out has an `underskott`, and the
 * plan does not hold. What is spent while working is not modelled. Selling from the ordinary
 * account at a loss (for example after a fall in the markets) gives the deduction and the
 * skattereduktion the law gives for losses on listed funds, through `kapitalbeskattning`.
 */
import {
  addRates,
  ore,
  rateFromDecimal,
  subOre,
  type Ore,
  type Rate,
  type Traced,
} from "@frihetsplan/rules";
import { KONTON, projiceraHushall, type Konto, type Pension } from "./hushall";

export { KONTON, type Konto, type Pension } from "./hushall";

const ZERO = ore(0);
const ONE = rateFromDecimal("1");

export interface Plan {
  /** The first projected year. */
  readonly startAr: number;
  /** The verified income year whose rules are used for every projected year. */
  readonly regelAr: number;
  readonly fodelsear: number;
  /** Works through the year before reaching this age; no wage from the year of this age. */
  readonly slutaJobbaAlder: number;
  /** The projection runs through the year the person reaches this age. */
  readonly tillAlder: number;
  /** Wage before tax per year while working. */
  readonly lonPerAr: Ore;
  /** Saved per year while working. */
  readonly sparandePerAr: Ore;
  /** Spending per year after stopping work, after tax. */
  readonly utgifterPerAr: Ore;
  /** ISK balance at the start of `startAr`. */
  readonly isk: Ore;
  /** Kapitalförsäkring balance at the start. Zero if absent. */
  readonly kf?: Ore;
  /** Ordinary account at the start: market value and what the holdings cost. Empty if absent. */
  readonly af?: { readonly varde: Ore; readonly omkostnadsbelopp: Ore };
  /** Which account to take from first, second and third. Default: ISK, kapitalförsäkring, ordinary. */
  readonly uttagsordning?: readonly Konto[];
  /** Where savings and unneeded pension are paid in. Default: ISK. */
  readonly sparaI?: Konto;
  readonly pensioner: readonly Pension[];
  /** Real return per year as a decimal: rateFromDecimal("0.03") is 3 %. May be negative. */
  readonly realAvkastning: Rate;
  /** Yearly fee as a share of the savings, taken from the return. Default: none. */
  readonly avgift?: Rate;
  /** A fall in the markets at the start of the year the person reaches `alder`. */
  readonly borsfall?: { readonly alder: number; readonly andel: Rate };
  readonly kommunalSkattesats: Rate;
  readonly begravningsavgiftssats: Rate;
  readonly kyrkoavgiftssats?: Rate;
}

export interface Projektionsar {
  readonly ar: number;
  /** The age the person reaches during the year. */
  readonly alder: number;
  readonly arbetar: boolean;
  readonly lon: Ore;
  readonly pension: Ore;
  /** Income tax and fees on wage and pension. */
  readonly skatt: Ore;
  readonly inkomstEfterSkatt: Ore;
  /** All accounts together at the start of the year, after any fall in the markets. */
  readonly tillgangarVidAretsIngang: Ore;
  /**
   * Tax on the savings this year: capital tax on the schablonintäkter, tax on gains realised
   * in the ordinary account, and the kapitalförsäkring's avkastningsskatt.
   */
  readonly kapitalskatt: Ore;
  /**
   * Reduction of the income tax for a deficit in kapital: a grundnivå deduction that no capital
   * income used up, or a loss realised in the ordinary account.
   */
  readonly skattereduktionKapital: Ore;
  /** Taken out of the accounts this year, for spending and tax (not the tax paid inside the KF). */
  readonly uttag: Ore;
  /** Paid in: savings while working, or pension that was not needed. */
  readonly insattning: Ore;
  readonly iskVidAretsSlut: Ore;
  readonly kfVidAretsSlut: Ore;
  readonly afVidAretsSlut: Ore;
  /** What the holdings in the ordinary account cost; the rest of its value is untaxed gain. */
  readonly afOmkostnadsbeloppVidAretsSlut: Ore;
  readonly tillgangarVidAretsSlut: Ore;
  /** What the accounts could not cover this year. Zero when the year holds. */
  readonly underskott: Ore;
}

export interface Projektion {
  readonly ar: readonly Projektionsar[];
  /** True if no year has an underskott. */
  readonly haller: boolean;
  /** The first year with an underskott, if any. */
  readonly forstaUnderskottAr: number | null;
  /** Income tax and tax on the savings, less the skattereduktion, summed over every year. */
  readonly summaSkatt: Ore;
  /**
   * Capital tax that would fall due if the ordinary account were sold at the end of the plan.
   * Plans that leave that account untouched have paid less tax so far, not less tax.
   */
  readonly latentSkattVidPlanensSlut: Ore;
}

function check(plan: Plan): void {
  const ages = [
    plan.slutaJobbaAlder,
    plan.tillAlder,
    ...plan.pensioner.flatMap((p) =>
      p.tillAlder === undefined ? [p.franAlder] : [p.franAlder, p.tillAlder],
    ),
    ...(plan.borsfall === undefined ? [] : [plan.borsfall.alder]),
  ];
  if (![plan.startAr, plan.regelAr, plan.fodelsear, ...ages].every(Number.isInteger)) {
    throw new RangeError("Years and ages must be whole numbers");
  }
  if (plan.tillAlder < plan.startAr - plan.fodelsear) {
    throw new RangeError("The plan ends before it starts");
  }
  const amounts = [
    plan.lonPerAr,
    plan.sparandePerAr,
    plan.utgifterPerAr,
    plan.isk,
    plan.kf ?? ZERO,
    plan.af?.varde ?? ZERO,
    plan.af?.omkostnadsbelopp ?? ZERO,
    ...plan.pensioner.map((p) => p.beloppPerAr),
  ];
  if (amounts.some((a) => a < 0)) throw new RangeError("Amounts cannot be negative");
  if ((plan.af?.varde ?? ZERO) === 0 && (plan.af?.omkostnadsbelopp ?? ZERO) > 0) {
    throw new RangeError("An empty ordinary account cannot have a cost");
  }
  if (plan.avgift !== undefined && plan.avgift.numerator < 0n) {
    throw new RangeError("The fee cannot be negative");
  }
  const ordning = plan.uttagsordning ?? KONTON;
  if (ordning.length !== KONTON.length || !KONTON.every((k) => ordning.includes(k))) {
    throw new RangeError("uttagsordning must name each of isk, kf and af once");
  }
  if (plan.borsfall !== undefined) {
    const { numerator } = plan.borsfall.andel;
    if (
      numerator < 0n ||
      addRates(ONE, { ...plan.borsfall.andel, numerator: -numerator }).numerator < 0n
    ) {
      throw new RangeError("A fall in the markets is a share between 0 and 100 %");
    }
  }
}

/** Project the plan year by year. A plan is a household of one person. */
export function projicera(plan: Plan): Traced<Projektion> {
  check(plan);
  const { result, trace } = projiceraHushall({
    startAr: plan.startAr,
    regelAr: plan.regelAr,
    tillAr: plan.fodelsear + plan.tillAlder,
    personer: [
      {
        fodelsear: plan.fodelsear,
        slutaJobbaAlder: plan.slutaJobbaAlder,
        lonPerAr: plan.lonPerAr,
        sparandePerAr: plan.sparandePerAr,
        isk: plan.isk,
        pensioner: plan.pensioner,
        ...(plan.kf === undefined ? {} : { kf: plan.kf }),
        ...(plan.af === undefined ? {} : { af: plan.af }),
        ...(plan.uttagsordning === undefined ? {} : { uttagsordning: plan.uttagsordning }),
        ...(plan.sparaI === undefined ? {} : { sparaI: plan.sparaI }),
        ...(plan.kyrkoavgiftssats === undefined ? {} : { kyrkoavgiftssats: plan.kyrkoavgiftssats }),
      },
    ],
    utgifterPerAr: plan.utgifterPerAr,
    realAvkastning: plan.realAvkastning,
    kommunalSkattesats: plan.kommunalSkattesats,
    begravningsavgiftssats: plan.begravningsavgiftssats,
    ...(plan.avgift === undefined ? {} : { avgift: plan.avgift }),
    ...(plan.borsfall === undefined
      ? {}
      : { borsfall: { ar: plan.fodelsear + plan.borsfall.alder, andel: plan.borsfall.andel } }),
  });
  const ar = result.ar.map((row): Projektionsar => {
    const person = row.personer[0];
    if (person === undefined) throw new RangeError("A plan has one person");
    return { ar: row.ar, ...person, underskott: row.underskott };
  });
  return { result: { ...result, ar }, trace };
}

/**
 * The lowest age to stop working, between `fran` and `till` inclusive, from which the plan
 * holds at that age and at every later age up to `till`. Null if it does not hold at `till`.
 * (A plan can hold at one age and fail at a later one, because pension that is paid while the
 * person still works is not saved in this model; such an early age is not reported.)
 * With `borsfallVidSlut`, each age is tried with a fall in the markets of that share in the
 * very year the person stops.
 */
export function tidigasteSlutaJobbaAlder(
  plan: Omit<Plan, "slutaJobbaAlder">,
  fran: number,
  till: number,
  borsfallVidSlut?: Rate,
): number | null {
  if (!Number.isInteger(fran) || !Number.isInteger(till) || fran > till) {
    throw new RangeError("The age range must be whole numbers with the first not above the last");
  }
  let earliest: number | null = null;
  for (let alder = till; alder >= fran; alder -= 1) {
    const candidate: Plan = {
      ...plan,
      slutaJobbaAlder: alder,
      ...(borsfallVidSlut === undefined ? {} : { borsfall: { alder, andel: borsfallVidSlut } }),
    };
    if (!projicera(candidate).result.haller) break;
    earliest = alder;
  }
  return earliest;
}

export interface Uttagsordning {
  readonly ordning: readonly Konto[];
  readonly summaSkatt: Ore;
  readonly haller: boolean;
  readonly forstaUnderskottAr: number | null;
  readonly tillgangarVidPlanensSlut: Ore;
  /** Capital tax still owed on the gain left in the ordinary account. */
  readonly latentSkatt: Ore;
  /** `tillgangarVidPlanensSlut` minus `latentSkatt`: the fairer figure to compare orders by. */
  readonly tillgangarEfterLatentSkatt: Ore;
}

/**
 * Run the plan once for every order of taking from the accounts that have money in them.
 * Results come back in a fixed order (not sorted by outcome); the caller must not present one
 * as recommended.
 */
export function jamforUttagsordningar(plan: Plan): Uttagsordning[] {
  const har: Record<Konto, boolean> = {
    isk: plan.isk > 0 || (plan.sparaI ?? "isk") === "isk",
    kf: (plan.kf ?? ZERO) > 0 || plan.sparaI === "kf",
    af: (plan.af?.varde ?? ZERO) > 0 || plan.sparaI === "af",
  };
  const aktiva = KONTON.filter((k) => har[k]);
  const tomma = KONTON.filter((k) => !har[k]);
  const permutations = (list: readonly Konto[]): Konto[][] =>
    list.length <= 1
      ? [[...list]]
      : list.flatMap((k) => permutations(list.filter((x) => x !== k)).map((rest) => [k, ...rest]));
  return permutations(aktiva).map((aktivOrdning) => {
    const ordning = [...aktivOrdning, ...tomma];
    const r = projicera({ ...plan, uttagsordning: ordning }).result;
    const kvar = r.ar.at(-1)?.tillgangarVidAretsSlut ?? ZERO;
    return {
      ordning: aktivOrdning,
      summaSkatt: r.summaSkatt,
      haller: r.haller,
      forstaUnderskottAr: r.forstaUnderskottAr,
      tillgangarVidPlanensSlut: kvar,
      latentSkatt: r.latentSkattVidPlanensSlut,
      tillgangarEfterLatentSkatt: subOre(kvar, r.latentSkattVidPlanensSlut),
    };
  });
}
