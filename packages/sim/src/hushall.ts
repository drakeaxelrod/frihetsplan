/**
 * Year-by-year projection of a household of one or two people: each works until an age, then
 * the household lives on savings and the pensions that have started. See
 * docs/decisions/0009-projections-in-todays-money.md.
 *
 * Everything is in today's money. Every year is taxed with the rules of `regelAr`. Ages are the
 * age a person reaches during the year. Each person is taxed on their own income and their own
 * accounts; the household shares its spending.
 *
 * Savings can be in three kinds of account: ISK, kapitalförsäkring (a Swedish one, where the
 * insurer pays the tax and charges the policy) and an ordinary account holding funds, where a
 * gain is taxed when units are sold.
 *
 * How one year works (each of these is an assumption, and the trace repeats them):
 * 1. If the plan has a fall in the markets for this year, every account loses that share first.
 * 2. Each person's income is the wage while working and the pensions that have started; it is
 *    taxed by the rules engine.
 * 3. While everyone in the household works (has a wage and has not reached the age to stop),
 *    each person pays in `sparandePerAr` (until `sparaTillAlder`, if one is given) and what the
 *    household spends is not modelled. From the year the first person has stopped, the
 *    household's income after tax is set against `utgifterPerAr`: what is over is saved by
 *    the people who earned it, in proportion to their income after tax, and what is missing
 *    has to come out of the savings.
 * 4. Tax on each person's savings is computed on the opening values plus that person's
 *    deposit, which the law counts in the tax base of an ISK (in full) and of a
 *    kapitalförsäkring (at half, as a deposit in the second half of the year). The
 *    kapitalförsäkring pays its avkastningsskatt out of itself; tax that the policy cannot
 *    pay at the start of the year is paid from the deposit. The schablonintäkter of the ISK
 *    and of the funds in the ordinary account are capital income, less the deduction for the
 *    skattefria grundnivån, which the ISK and the kapitalförsäkring share. A part of the
 *    deduction that these incomes do not use up is set against gains realised the same year,
 *    and what then remains gives a skattereduktion against the income tax
 *    (inkomstskattelagen 67 kap. 10 §). The deduction is per person.
 * 5. What is missing for the household's spending is divided between the people in proportion
 *    to their savings at the start of the year. Each person then has to take out that share
 *    plus their own capital tax. Money that the person is to pay in the same year is used
 *    first. The rest is taken at the start of the year from the person's accounts in
 *    `uttagsordning`. Selling from the ordinary account realises its share of the gain, which
 *    is taxed at the capital tax rate; enough is sold to cover that tax too. What one person's
 *    accounts cannot cover is taken from the other person's accounts. The person who sells is
 *    taxed on the gain, and handing the money over is not taxed (inkomstskattelagen 8 kap. 2 §:
 *    "Förvärv genom arv, testamente, gåva eller bodelning är skattefria").
 * 6. What is left grows by the real return minus the yearly fee.
 * 7. At the end of the year each person's deposit is paid in to their `sparaI`, together with
 *    their skattereduktion if there was one.
 * One-off amounts (`handelser`), such as an inheritance or a large purchase, are after tax and
 * in today's money. Money that goes out is added to what the household is missing that year,
 * also in a year when everyone works. Money that comes in is one more deposit by the person
 * named. Whatever is to be paid in during a year, by anyone in the household, covers what the
 * household is missing that year before any account is touched; only what is left is paid in
 * at the end of the year to that person's `sparaI`, and only that is in the tax base. In a
 * year when everyone works, a one-off amount that neither the year's saving nor the accounts
 * can cover is taken to be paid out of the wage (the household's spending is not modelled in
 * those years), up to the year's income after tax less the planned saving, and that part is
 * not an `underskott`. The projection does not know what the money is
 * for and computes no tax on the event itself.
 * A year in which the accounts cannot cover what has to come out has an `underskott`, and the
 * plan does not hold. Selling from the ordinary account at a loss (for example after a fall in
 * the markets) gives the deduction and the skattereduktion the law gives for losses on listed
 * funds, through `kapitalbeskattning`. Nobody dies in the projection: both people are followed
 * to `tillAr`.
 */
import {
  addOre,
  addRates,
  applyRate,
  fondSchablonintakt,
  inkomstskatt,
  iskSkatt,
  kapitalbeskattning,
  skattereduktionForOutnyttjatGrundnivaavdrag,
  kfAvkastningsskatt,
  maxOre,
  minOre,
  multiplyDivideOre,
  ore,
  percentFigure,
  rateFromDecimal,
  rateToString,
  subOre,
  subtractRates,
  sumOre,
  type Ore,
  type Rate,
  type Traced,
  type TraceStep,
} from "@frihetsplan/rules";

const ZERO = ore(0);
const ONE = rateFromDecimal("1");
const NOLL = rateFromDecimal("0");

export type Konto = "isk" | "kf" | "af";
export const KONTON: readonly Konto[] = ["isk", "kf", "af"];

export interface Pension {
  /** A name for the trace, for example "allman" or "tjanstepension". */
  readonly namn: string;
  /** Paid from the year the person reaches this age. */
  readonly franAlder: number;
  /** Paid until, but not including, the year the person reaches this age. Lifelong if absent. */
  readonly tillAlder?: number;
  /** Before tax, per year, in today's money. */
  readonly beloppPerAr: Ore;
}

export interface Person {
  readonly fodelsear: number;
  /** Works through the year before reaching this age; no wage from the year of this age. */
  readonly slutaJobbaAlder: number;
  /** Wage before tax per year while working. */
  readonly lonPerAr: Ore;
  /** Paid in to `sparaI` at the end of each year in which everyone in the household works. */
  readonly sparandePerAr: Ore;
  /**
   * No `sparandePerAr` is paid in from the year the person reaches this age, though the wage
   * goes on until `slutaJobbaAlder`. Absent: the saving goes on as long as the wage. It only
   * matters in years when everyone works: in other years the plan's saving is not used at all.
   */
  readonly sparaTillAlder?: number;
  /** Value of the ISK at the start of `startAr`. */
  readonly isk: Ore;
  /** Value of a Swedish kapitalförsäkring at the start of `startAr`. */
  readonly kf?: Ore;
  /** An ordinary account with funds: its value and what the holdings cost. */
  readonly af?: { readonly varde: Ore; readonly omkostnadsbelopp: Ore };
  /** The order in which the accounts are used. Default: isk, kf, af. */
  readonly uttagsordning?: readonly Konto[];
  /** The account that deposits go to. Default: isk. */
  readonly sparaI?: Konto;
  readonly pensioner: readonly Pension[];
  readonly kyrkoavgiftssats?: Rate;
}

/** A one-off amount in one year, after tax, in today's money. */
export interface Handelse {
  readonly ar: number;
  /** "in": money the household receives. "ut": money it spends beyond its yearly spending. */
  readonly typ: "in" | "ut";
  readonly belopp: Ore;
  /** For "in": whose account it is paid in to, as an index in `personer`. Default: the first. */
  readonly person?: number;
}

/**
 * A lasting change in the household's yearly spending from one year on: a mortgage that is
 * paid off, children who move out, a move to somewhere cheaper or dearer. In today's money.
 */
export interface Utgiftsandring {
  /** The first year the change applies to. It applies to every year after it too. */
  readonly franAr: number;
  /** "mindre": the spending goes down by `beloppPerAr`. "mer": it goes up. */
  readonly typ: "mindre" | "mer";
  readonly beloppPerAr: Ore;
}

export interface Hushall {
  /** The first projected year. */
  readonly startAr: number;
  /** The verified income year whose rules are used for every projected year. */
  readonly regelAr: number;
  /** The last projected year. */
  readonly tillAr: number;
  /** One or two people. */
  readonly personer: readonly Person[];
  /** What the household spends per year, after tax, from the year the first person stops. */
  readonly utgifterPerAr: Ore;
  /**
   * Lasting changes to `utgifterPerAr` from given years on. Changes that start the same year
   * are added up; then the years are applied in turn to the spending as it stands, and a
   * decrease stops at zero: a later increase is added to zero, not to a negative amount. Like
   * the spending itself they matter only from the year the first person stops working.
   */
  readonly utgiftsandringar?: readonly Utgiftsandring[];
  /** Yearly real return on the savings, before the fee. */
  readonly realAvkastning: Rate;
  /**
   * A real return for each projected year in turn, before the fee, in place of
   * `realAvkastning`. One entry per year from `startAr` to `tillAr`.
   */
  readonly realAvkastningPerAr?: readonly Rate[];
  /** Yearly fee on the savings, as a share of the value. */
  readonly avgift?: Rate;
  /** A fall in the markets at the start of one year: every account loses this share. */
  readonly borsfall?: { readonly ar: number; readonly andel: Rate };
  /** One-off amounts in given years. Each year must lie inside the plan. */
  readonly handelser?: readonly Handelse[];
  readonly kommunalSkattesats: Rate;
  readonly begravningsavgiftssats: Rate;
}

export interface PersonAr {
  /** The age the person reaches during the year. */
  readonly alder: number;
  readonly arbetar: boolean;
  readonly lon: Ore;
  readonly pension: Ore;
  /** Income tax and fees on wage and pension. */
  readonly skatt: Ore;
  readonly inkomstEfterSkatt: Ore;
  /** The person's accounts together at the start of the year, after any fall in the markets. */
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
  /** Paid in: savings while working, or income that was not needed. */
  readonly insattning: Ore;
  readonly iskVidAretsSlut: Ore;
  readonly kfVidAretsSlut: Ore;
  readonly afVidAretsSlut: Ore;
  /** What the holdings in the ordinary account cost; the rest of its value is untaxed gain. */
  readonly afOmkostnadsbeloppVidAretsSlut: Ore;
  readonly tillgangarVidAretsSlut: Ore;
}

export interface Hushallsar {
  readonly ar: number;
  readonly personer: readonly PersonAr[];
  readonly tillgangarVidAretsIngang: Ore;
  readonly tillgangarVidAretsSlut: Ore;
  /**
   * The household's spending this year with the changes that have started: `utgifterPerAr`
   * and `utgiftsandringar`. The amount is the same in a year when everyone works, though the
   * spending is not set against the income then.
   */
  readonly utgifter: Ore;
  /** What the household's income after tax did not cover of its spending this year. */
  readonly saknasForUtgifter: Ore;
  /** One-off amounts received this year. */
  readonly engangsbeloppIn: Ore;
  /** One-off amounts spent this year. They are part of `saknasForUtgifter`. */
  readonly engangsbeloppUt: Ore;
  /**
   * What the year's saving and the accounts could not cover in a year when everyone works and
   * a one-off amount went out: taken to be paid out of the wage. At most `engangsbeloppUt` and
   * at most the year's income after tax less the planned saving. When the accounts were
   * emptied it can include the year's tax on the savings.
   */
  readonly engangsbeloppUrLon: Ore;
  /** What the accounts could not cover this year. Zero when the year holds. */
  readonly underskott: Ore;
}

export interface Hushallsprojektion {
  readonly ar: readonly Hushallsar[];
  /** True if no year has an underskott. */
  readonly haller: boolean;
  /** The first year with an underskott, if any. */
  readonly forstaUnderskottAr: number | null;
  /** Income tax and tax on the savings, less the skattereduktion, summed over every year. */
  readonly summaSkatt: Ore;
  /**
   * Capital tax that would fall due if the ordinary accounts were sold at the end of the plan.
   * Plans that leave those accounts untouched have paid less tax so far, not less tax.
   */
  readonly latentSkattVidPlanensSlut: Ore;
}

function checkHushall(h: Hushall): void {
  if (h.personer.length < 1 || h.personer.length > 2) {
    throw new RangeError("A household is one or two people");
  }
  const ages = h.personer.flatMap((p) => [
    p.slutaJobbaAlder,
    p.fodelsear,
    ...(p.sparaTillAlder === undefined ? [] : [p.sparaTillAlder]),
    ...p.pensioner.flatMap((x) =>
      x.tillAlder === undefined ? [x.franAlder] : [x.franAlder, x.tillAlder],
    ),
  ]);
  const handelser = h.handelser ?? [];
  const utgiftsandringar = h.utgiftsandringar ?? [];
  const years = [
    h.startAr,
    h.regelAr,
    h.tillAr,
    ...(h.borsfall ? [h.borsfall.ar] : []),
    ...handelser.flatMap((x) => [x.ar, x.person ?? 0]),
    ...utgiftsandringar.map((x) => x.franAr),
  ];
  if (![...years, ...ages].every(Number.isInteger)) {
    throw new RangeError("Years and ages must be whole numbers");
  }
  if (h.tillAr < h.startAr) throw new RangeError("The plan ends before it starts");
  const amounts = [
    h.utgifterPerAr,
    ...handelser.map((x) => x.belopp),
    ...utgiftsandringar.map((x) => x.beloppPerAr),
    ...h.personer.flatMap((p) => [
      p.lonPerAr,
      p.sparandePerAr,
      p.isk,
      p.kf ?? ZERO,
      p.af?.varde ?? ZERO,
      p.af?.omkostnadsbelopp ?? ZERO,
      ...p.pensioner.map((x) => x.beloppPerAr),
    ]),
  ];
  if (amounts.some((a) => a < 0)) throw new RangeError("Amounts cannot be negative");
  for (const x of handelser) {
    if (x.ar < h.startAr || x.ar > h.tillAr) {
      throw new RangeError("A one-off amount must fall in a year inside the plan");
    }
    if ((x.typ as string) !== "in" && (x.typ as string) !== "ut") {
      throw new RangeError('A one-off amount is "in" or "ut"');
    }
    const person = x.typ === "in" ? (x.person ?? 0) : 0;
    if (person < 0 || person >= h.personer.length) {
      throw new RangeError("A one-off amount names a person the household does not have");
    }
  }
  for (const x of utgiftsandringar) {
    if (x.franAr < h.startAr || x.franAr > h.tillAr) {
      throw new RangeError("A change in spending must start in a year inside the plan");
    }
    if ((x.typ as string) !== "mindre" && (x.typ as string) !== "mer") {
      throw new RangeError('A change in spending is "mindre" or "mer"');
    }
  }
  for (const p of h.personer) {
    if ((p.af?.varde ?? ZERO) === 0 && (p.af?.omkostnadsbelopp ?? ZERO) > 0) {
      throw new RangeError("An empty ordinary account cannot have a cost");
    }
    const ordning = p.uttagsordning ?? KONTON;
    if (ordning.length !== KONTON.length || !KONTON.every((k) => ordning.includes(k))) {
      throw new RangeError("uttagsordning must name each of isk, kf and af once");
    }
  }
  if (h.avgift !== undefined && h.avgift.numerator < 0n) {
    throw new RangeError("The fee cannot be negative");
  }
  if (h.borsfall !== undefined) {
    const { numerator } = h.borsfall.andel;
    if (
      numerator < 0n ||
      addRates(ONE, { ...h.borsfall.andel, numerator: -numerator }).numerator < 0n
    ) {
      throw new RangeError("A fall in the markets is a share between 0 and 100 %");
    }
  }
}

/**
 * Divide `total` in proportion to `weights`, rounding each share down; what rounding leaves
 * over goes to the first share. With no weight at all, everything goes to the first.
 */
function fordela(total: Ore, weights: readonly Ore[]): Ore[] {
  const sum = sumOre(weights);
  if (sum === 0) return weights.map((_, i) => (i === 0 ? total : ZERO));
  const shares = weights.map((w) => multiplyDivideOre(total, w, sum, "floor"));
  const rest = subOre(total, sumOre(shares));
  return shares.map((s, i) => (i === 0 ? addOre(s, rest) : s));
}

/** One person's accounts and what has happened to them so far this year. */
interface Konton {
  isk: Ore;
  kf: Ore;
  af: Ore;
  afOmkostnad: Ore;
  avdragKvar: Ore;
  uttag: Ore;
  vinstskatt: Ore;
  saltAf: Ore;
  realiseradForlust: Ore;
}

/** Take `behov` out of the accounts in `ordning`. Returns what they could not cover. */
function taUt(k: Konton, ordning: readonly Konto[], behovIn: Ore, kapitalskattesats: Rate): Ore {
  let behov = behovIn;
  for (const konto of ordning) {
    if (behov === 0) break;
    if (konto === "isk") {
      const ut = minOre(behov, k.isk);
      k.isk = subOre(k.isk, ut);
      k.uttag = addOre(k.uttag, ut);
      behov = subOre(behov, ut);
    } else if (konto === "kf") {
      const ut = minOre(behov, k.kf);
      k.kf = subOre(k.kf, ut);
      k.uttag = addOre(k.uttag, ut);
      behov = subOre(behov, ut);
    } else if (k.af > 0) {
      // Each krona sold carries the account's share of gain. Gain up to `avdragKvar` is not
      // taxed; tax on the rest is paid from the sale.
      const af = k.af;
      const vinst = maxOre(subOre(af, k.afOmkostnad), ZERO);
      const skattefri = minOre(k.avdragKvar, vinst);
      const skattOmAlltSaljs = applyRate(subOre(vinst, skattefri), kapitalskattesats, "floor");
      const nettoOmAlltSaljs = subOre(af, skattOmAlltSaljs);
      const netto = minOre(behov, nettoOmAlltSaljs);
      let salt: Ore;
      if (netto === nettoOmAlltSaljs) {
        salt = af;
      } else if (multiplyDivideOre(netto, vinst, af, "ceil") <= k.avdragKvar) {
        // The gain in what is sold fits inside the unused deduction: no tax on the sale.
        salt = netto;
      } else {
        // sold - rate x (sold x vinst/af - avdragKvar) = netto, solved for sold.
        const skattPaAvdraget = applyRate(k.avdragKvar, kapitalskattesats, "floor");
        const skattPaHelaVinsten = applyRate(vinst, kapitalskattesats, "floor");
        salt = minOre(
          multiplyDivideOre(
            subOre(netto, skattPaAvdraget),
            af,
            subOre(af, skattPaHelaVinsten),
            "ceil",
          ),
          af,
        );
      }
      const realiserad = salt === af ? vinst : multiplyDivideOre(vinst, salt, af, "floor");
      k.avdragKvar = subOre(k.avdragKvar, minOre(k.avdragKvar, realiserad));
      // What the units sold cost beyond what they fetched is a realised loss.
      const forlust = maxOre(subOre(k.afOmkostnad, af), ZERO);
      k.realiseradForlust = addOre(
        k.realiseradForlust,
        salt === af ? forlust : multiplyDivideOre(forlust, salt, af, "floor"),
      );
      const skattPaSalt = subOre(salt, netto);
      k.afOmkostnad =
        salt === af
          ? ZERO
          : subOre(k.afOmkostnad, multiplyDivideOre(k.afOmkostnad, salt, af, "floor"));
      k.af = subOre(af, salt);
      k.saltAf = addOre(k.saltAf, salt);
      k.uttag = addOre(k.uttag, salt);
      k.vinstskatt = addOre(k.vinstskatt, skattPaSalt);
      behov = subOre(behov, netto);
    }
  }
  return behov;
}

/** Project the household year by year. */
export function projiceraHushall(h: Hushall): Traced<Hushallsprojektion> {
  checkHushall(h);
  const year = h.regelAr;
  const avgift = h.avgift ?? NOLL;
  const perAr = h.realAvkastningPerAr;
  if (perAr !== undefined && perAr.length !== h.tillAr - h.startAr + 1) {
    throw new RangeError("realAvkastningPerAr must have one return for each projected year");
  }
  for (const avkastning of perAr ?? [h.realAvkastning]) {
    if (addRates(ONE, subtractRates(avkastning, avgift)).numerator <= 0n) {
      throw new RangeError("The return minus the fee cannot be -100 % or lower");
    }
  }
  const kapitalskattesats = percentFigure(year, "kapital.skattesats");
  const flera = h.personer.length > 1;

  const konton: Konton[] = h.personer.map((p) => ({
    isk: p.isk,
    kf: p.kf ?? ZERO,
    af: p.af?.varde ?? ZERO,
    afOmkostnad: p.af?.omkostnadsbelopp ?? ZERO,
    avdragKvar: ZERO,
    uttag: ZERO,
    vinstskatt: ZERO,
    saltAf: ZERO,
    realiseradForlust: ZERO,
  }));
  const ordningar = h.personer.map((p) => p.uttagsordning ?? KONTON);
  const sparaI = h.personer.map((p) => p.sparaI ?? "isk");
  const at = <T>(list: readonly T[], i: number): T => {
    const value = list[i];
    if (value === undefined) throw new RangeError("Person index out of range");
    return value;
  };

  const rows: Hushallsar[] = [];
  const trace: TraceStep[] = [];

  for (let ar = h.startAr; ar <= h.tillAr; ar += 1) {
    const realAvkastning = perAr?.[ar - h.startAr] ?? h.realAvkastning;
    const tillvaxt = addRates(ONE, subtractRates(realAvkastning, avgift));

    // 1. A fall in the markets, if this is the year.
    const fall = h.borsfall?.ar === ar ? h.borsfall.andel : null;
    for (const k of konton) {
      if (fall !== null) {
        const kvar = subtractRates(ONE, fall);
        k.isk = applyRate(k.isk, kvar, "floor");
        k.kf = applyRate(k.kf, kvar, "floor");
        k.af = applyRate(k.af, kvar, "floor");
        if (k.af === 0) k.afOmkostnad = ZERO;
      }
      k.uttag = ZERO;
      k.vinstskatt = ZERO;
      k.saltAf = ZERO;
      k.realiseradForlust = ZERO;
    }
    const ingang = konton.map((k) => sumOre([k.isk, k.kf, k.af]));
    const tillgangarVidAretsIngang = sumOre(ingang);

    // 2. Income and income tax, at the age each person has in this year.
    const inkomster = h.personer.map((p) => {
      const alder = ar - p.fodelsear;
      // Someone without a wage is not working, whatever age they gave for stopping: otherwise
      // the household's spending would go unmodelled while nobody earns anything.
      const arbetar = alder < p.slutaJobbaAlder && p.lonPerAr > 0;
      const lon = arbetar ? p.lonPerAr : ZERO;
      const pension = sumOre(
        p.pensioner
          .filter((x) => alder >= x.franAlder && (x.tillAlder === undefined || alder < x.tillAlder))
          .map((x) => x.beloppPerAr),
      );
      const skatt = inkomstskatt(year, {
        fodelsear: year - alder,
        arbetsinkomst: lon,
        pensionsinkomst: pension,
        kommunalSkattesats: h.kommunalSkattesats,
        begravningsavgiftssats: h.begravningsavgiftssats,
        ...(p.kyrkoavgiftssats === undefined ? {} : { kyrkoavgiftssats: p.kyrkoavgiftssats }),
      });
      return { alder, arbetar, lon, pension, skatt };
    });
    const efterSkatt = inkomster.map((i) => i.skatt.result.efterSkatt);
    const summaEfterSkatt = sumOre(efterSkatt);

    // 3. Planned deposits and what is missing for the household's spending.
    const allaArbetar = inkomster.every((i) => i.arbetar);
    // The year's spending: the plan's, with every lasting change that has started. Changes
    // that start the same year are added up first, so their order does not matter; then the
    // years are applied in turn with a floor at zero after each.
    const nettoPerAr = new Map<number, number>();
    for (const x of h.utgiftsandringar ?? []) {
      if (x.franAr > ar) continue;
      const netto = x.typ === "mer" ? x.beloppPerAr : 0 - x.beloppPerAr;
      nettoPerAr.set(x.franAr, (nettoPerAr.get(x.franAr) ?? 0) + netto);
    }
    const aretsUtgifter = [...nettoPerAr.entries()]
      .sort(([a], [b]) => a - b)
      .reduce((sum, [, netto]) => maxOre(ore(sum + netto), ZERO), h.utgifterPerAr);
    const andringHittills = aretsUtgifter - h.utgifterPerAr;
    // One-off amounts this year: money in is one more deposit for the person named, money out
    // is added to what is missing.
    const aretsHandelser = (h.handelser ?? []).filter((x) => x.ar === ar);
    const engangsbeloppIn = sumOre(
      aretsHandelser.filter((x) => x.typ === "in").map((x) => x.belopp),
    );
    const engangsbeloppUt = sumOre(
      aretsHandelser.filter((x) => x.typ === "ut").map((x) => x.belopp),
    );
    const engangsIn = h.personer.map((_, i) =>
      sumOre(
        aretsHandelser.filter((x) => x.typ === "in" && (x.person ?? 0) === i).map((x) => x.belopp),
      ),
    );
    // The saving each person pays in this year: none from the age they have said it stops.
    const sparandetUpphort = h.personer.map(
      (p, i) => p.sparaTillAlder !== undefined && at(inkomster, i).alder >= p.sparaTillAlder,
    );
    const aretsSparande = h.personer.map((p, i) =>
      at(sparandetUpphort, i) ? ZERO : p.sparandePerAr,
    );
    const planerad = (
      allaArbetar
        ? aretsSparande
        : fordela(maxOre(subOre(summaEfterSkatt, aretsUtgifter), ZERO), efterSkatt)
    ).map((belopp, i) => addOre(belopp, at(engangsIn, i)));
    const saknas = addOre(
      allaArbetar ? ZERO : maxOre(subOre(aretsUtgifter, summaEfterSkatt), ZERO),
      engangsbeloppUt,
    );
    // Money that is to be paid in this year covers what the household is missing before
    // anyone's accounts are touched, whoever it belongs to: first a one-off amount that came
    // in, then the year's ordinary saving. (Without a one-off amount there is a planned
    // deposit only in a year when nothing is missing.) Only what is then left is a deposit,
    // and only that is in the tax base.
    const insattningar = [...planerad];
    let saknasKvar = saknas;
    for (const tak of [engangsIn, insattningar]) {
      h.personer.forEach((_, i) => {
        const anvant = minOre(saknasKvar, minOre(at(tak, i), at(insattningar, i)));
        insattningar[i] = subOre(at(insattningar, i), anvant);
        saknasKvar = subOre(saknasKvar, anvant);
      });
    }
    const saknasDelar = fordela(saknasKvar, ingang);

    // 4. Tax on each person's savings. The deposit is in the tax base of the account it goes
    // to.
    const skatter = h.personer.map((_, i) => {
      const k = at(konton, i);
      const spara = at(sparaI, i);
      const insattning = at(insattningar, i);
      const kfSkatt = kfAvkastningsskatt(
        year,
        {
          vardeVidAretsIngang: k.kf,
          premierForstaHalvaret: ZERO,
          premierAndraHalvaret: spara === "kf" ? insattning : ZERO,
        },
        { utlandsk: false },
      );
      // The insurer takes the tax out of the policy. What the policy cannot pay at the start
      // of the year (tax on a premium into a small or empty policy) comes out of the premium.
      const kfSkattAr = kfSkatt.result.skatt;
      const kfSkattUrForsakringen = minOre(kfSkattAr, k.kf);
      const kfSkattUrPremien = subOre(kfSkattAr, kfSkattUrForsakringen);
      k.kf = subOre(k.kf, kfSkattUrForsakringen);

      const iskAr = iskSkatt(year, {
        konton: [
          {
            kvartalsvarden: [k.isk, k.isk, k.isk, k.isk],
            insattningar: spara === "isk" ? insattning : ZERO,
          },
        ],
        kfUnderlag: kfSkatt.result.kapitalunderlag,
      });
      const fond = fondSchablonintakt(year, k.af);
      // The part of the deduction that the ISK did not use lowers the funds' schablonintäkt,
      // and what is still left can absorb gains realised this year.
      const overAvdrag = iskAr.result.avdragUtoverSchablonintakt;
      const fondAttBeskatta = maxOre(subOre(fond.result, overAvdrag), ZERO);
      k.avdragKvar = maxOre(subOre(overAvdrag, fond.result), ZERO);
      const schablonskatt = addOre(
        iskAr.result.skatt,
        applyRate(fondAttBeskatta, kapitalskattesats, "floor"),
      );
      return { kfSkatt, kfSkattAr, kfSkattUrPremien, iskAr, fond, schablonskatt };
    });

    // 5. What has to come out of the accounts: each person's share of what is still missing
    // and their own tax on the savings. Their own deposit pays their own tax first.
    let rest: Ore = ZERO;
    h.personer.forEach((_, i) => {
      const s = at(skatter, i);
      const egenSkatt = addOre(s.schablonskatt, s.kfSkattUrPremien);
      const kvittat = minOre(egenSkatt, at(insattningar, i));
      insattningar[i] = subOre(at(insattningar, i), kvittat);
      const kvar = taUt(
        at(konton, i),
        at(ordningar, i),
        addOre(at(saknasDelar, i), subOre(egenSkatt, kvittat)),
        kapitalskattesats,
      );
      rest = addOre(rest, kvar);
    });
    // What one person's accounts could not cover is taken from the other's: first from what
    // the other is still to pay in this year, then from the other's accounts.
    const forDenAndra = planerad.map(() => ZERO);
    if (flera && rest > 0) {
      h.personer.forEach((_, i) => {
        const urInsattning = minOre(rest, at(insattningar, i));
        insattningar[i] = subOre(at(insattningar, i), urInsattning);
        forDenAndra[i] = urInsattning;
        rest = subOre(rest, urInsattning);
      });
      h.personer.forEach((_, i) => {
        const kvar = taUt(at(konton, i), at(ordningar, i), rest, kapitalskattesats);
        forDenAndra[i] = addOre(at(forDenAndra, i), subOre(rest, kvar));
        rest = kvar;
      });
    }
    // While everyone works the household's spending is not modelled, so nothing says the wage
    // has no room. What a one-off amount leaves uncovered after the year's saving and the
    // accounts is then taken to be paid out of the wage, and is not a shortfall: at most the
    // year's income after tax less the saving that was already counted.
    const utrymmeILon = maxOre(subOre(summaEfterSkatt, sumOre(aretsSparande)), ZERO);
    const engangsbeloppUrLon = allaArbetar
      ? minOre(minOre(rest, engangsbeloppUt), utrymmeILon)
      : ZERO;
    rest = subOre(rest, engangsbeloppUrLon);
    const underskott = rest;

    const personrader: PersonAr[] = [];
    const personsteg: TraceStep[] = [];
    h.personer.forEach((_, i) => {
      const k = at(konton, i);
      const inkomst = at(inkomster, i);
      const s = at(skatter, i);
      const skatt = inkomst.skatt;
      const spara = at(sparaI, i);

      // A deduction that nothing used up reduces the income tax; the money is saved.
      const tillgangligSkatt = subOre(
        addOre(skatt.result.kommunalInkomstskatt, skatt.result.statligInkomstskatt),
        sumOre([
          skatt.result.skattereduktionPensionsavgift,
          skatt.result.jobbskatteavdrag,
          skatt.result.skattereduktionForvarvsinkomst,
        ]),
      );
      let skattereduktion: Ore;
      let aterbetaldSchablonskatt: Ore = ZERO;
      let kapitalsteg: readonly TraceStep[];
      if (k.realiseradForlust > 0) {
        // A loss changes the whole capital net, so compute it as the law does. Tax already
        // taken on the schablonintäkter that the loss wipes out is given back.
        const netto = kapitalbeskattning(year, {
          schablonintakter: addOre(s.iskAr.result.schablonintakt, s.fond.result),
          vinster: ZERO,
          forluster: k.realiseradForlust,
          grundnivaAvdrag: s.iskAr.result.avdrag,
          tillgangligSkatt,
        });
        aterbetaldSchablonskatt = maxOre(subOre(s.schablonskatt, netto.result.skatt), ZERO);
        skattereduktion = netto.result.skattereduktion;
        kapitalsteg = netto.trace;
      } else {
        const reduktion = skattereduktionForOutnyttjatGrundnivaavdrag(
          year,
          k.avdragKvar,
          tillgangligSkatt,
        );
        skattereduktion = reduktion.result;
        kapitalsteg = reduktion.trace;
      }
      const insattning = sumOre([at(insattningar, i), skattereduktion, aterbetaldSchablonskatt]);

      // 6. Growth on what is left.
      k.isk = applyRate(k.isk, tillvaxt, "floor");
      k.kf = applyRate(k.kf, tillvaxt, "floor");
      k.af = applyRate(k.af, tillvaxt, "floor");

      // 7. Paid in at the end of the year.
      if (spara === "isk") k.isk = addOre(k.isk, insattning);
      else if (spara === "kf") k.kf = addOre(k.kf, insattning);
      else {
        k.af = addOre(k.af, insattning);
        k.afOmkostnad = addOre(k.afOmkostnad, insattning);
      }

      const kapitalskatt = sumOre([
        subOre(s.schablonskatt, aterbetaldSchablonskatt),
        k.vinstskatt,
        s.kfSkattAr,
      ]);
      const tillgangarVidAretsSlut = sumOre([k.isk, k.kf, k.af]);
      personrader.push({
        alder: inkomst.alder,
        arbetar: inkomst.arbetar,
        lon: inkomst.lon,
        pension: inkomst.pension,
        skatt: skatt.result.skatt,
        inkomstEfterSkatt: skatt.result.efterSkatt,
        tillgangarVidAretsIngang: at(ingang, i),
        kapitalskatt,
        skattereduktionKapital: skattereduktion,
        uttag: k.uttag,
        insattning,
        iskVidAretsSlut: k.isk,
        kfVidAretsSlut: k.kf,
        afVidAretsSlut: k.af,
        afOmkostnadsbeloppVidAretsSlut: k.afOmkostnad,
        tillgangarVidAretsSlut,
      });
      personsteg.push({
        kind: "projektion.ar",
        year,
        figures: ["kapital.skattesats"],
        inputs: {
          ...(flera
            ? {
                person: i + 1,
                planerad_insattning: at(planerad, i),
                tackt_for_den_andra: at(forDenAndra, i),
              }
            : {}),
          projicerat_ar: ar,
          alder: inkomst.alder,
          arbetar: inkomst.arbetar,
          ...(at(h.personer, i).sparaTillAlder === undefined
            ? {}
            : { sparandet_har_upphort: at(sparandetUpphort, i) }),
          borsfall: fall === null ? null : rateToString(fall),
          lon: inkomst.lon,
          pension: inkomst.pension,
          skatt: skatt.result.skatt,
          inkomst_efter_skatt: skatt.result.efterSkatt,
          utgifter: allaArbetar ? null : aretsUtgifter,
          ...(andringHittills === 0
            ? {}
            : {
                utgifter_i_planen: h.utgifterPerAr,
                andring_av_utgifterna_hittills: ore(andringHittills),
              }),
          engangsbelopp_in: engangsbeloppIn,
          engangsbelopp_ut: engangsbeloppUt,
          engangsbelopp_ur_lon: engangsbeloppUrLon,
          tillgangar_vid_arets_ingang: at(ingang, i),
          skatt_pa_schablonintakter: s.schablonskatt,
          salt_fran_vanligt_konto: k.saltAf,
          skatt_pa_vinst_vid_forsaljning: k.vinstskatt,
          avkastningsskatt_i_kapitalforsakringen: s.kfSkattAr,
          skattereduktion_kapital: skattereduktion,
          realiserad_forlust: k.realiseradForlust,
          aterbetald_skatt_pa_schablonintakter: aterbetaldSchablonskatt,
          saknas_for_utgifter: at(saknasDelar, i),
          uttag: k.uttag,
          uttagsordning: at(ordningar, i).join(", "),
          insattning,
          sparas_i: spara,
          isk_vid_arets_slut: k.isk,
          kf_vid_arets_slut: k.kf,
          vanligt_konto_vid_arets_slut: k.af,
          vanligt_konto_omkostnadsbelopp: k.afOmkostnad,
          real_avkastning: rateToString(realAvkastning),
          avgift: rateToString(avgift),
          underskott,
          penningvarde: `today's money (${String(h.startAr)})`,
          regler: `income year ${String(year)}, held constant`,
        },
        output: tillgangarVidAretsSlut,
        steps: [
          ...skatt.trace,
          ...s.iskAr.trace,
          ...s.fond.trace,
          ...s.kfSkatt.trace,
          ...kapitalsteg,
        ],
      });
    });

    const tillgangarVidAretsSlut = sumOre(personrader.map((p) => p.tillgangarVidAretsSlut));
    rows.push({
      ar,
      personer: personrader,
      tillgangarVidAretsIngang,
      tillgangarVidAretsSlut,
      utgifter: aretsUtgifter,
      saknasForUtgifter: saknas,
      engangsbeloppIn,
      engangsbeloppUt,
      engangsbeloppUrLon,
      underskott,
    });
    if (flera) {
      trace.push({
        kind: "projektion.hushallsar",
        year,
        figures: [],
        inputs: {
          projicerat_ar: ar,
          alla_arbetar: allaArbetar,
          hushallets_inkomst_efter_skatt: summaEfterSkatt,
          utgifter: allaArbetar ? null : aretsUtgifter,
          ...(andringHittills === 0
            ? {}
            : {
                utgifter_i_planen: h.utgifterPerAr,
                andring_av_utgifterna_hittills: ore(andringHittills),
              }),
          saknas_for_utgifter: saknas,
          engangsbelopp_in: engangsbeloppIn,
          engangsbelopp_ut: engangsbeloppUt,
          engangsbelopp_ur_lon: engangsbeloppUrLon,
          tillgangar_vid_arets_ingang: tillgangarVidAretsIngang,
          underskott,
        },
        output: tillgangarVidAretsSlut,
        steps: personsteg,
      });
    } else {
      trace.push(...personsteg);
    }
  }

  const first = rows.find((r) => r.underskott > 0);
  return {
    result: {
      ar: rows,
      haller: first === undefined,
      forstaUnderskottAr: first?.ar ?? null,
      summaSkatt: subOre(
        sumOre(rows.flatMap((r) => r.personer.flatMap((p) => [p.skatt, p.kapitalskatt]))),
        sumOre(rows.flatMap((r) => r.personer.map((p) => p.skattereduktionKapital))),
      ),
      latentSkattVidPlanensSlut: sumOre(
        konton.map((k) =>
          applyRate(maxOre(subOre(k.af, k.afOmkostnad), ZERO), kapitalskattesats, "floor"),
        ),
      ),
    },
    trace,
  };
}

/**
 * The earliest calendar year, between `franAr` and `tillAr` inclusive, in which everyone in the
 * household can stop working (each at the age they reach that year), such that the plan holds
 * for that year and for every later year up to `tillAr`. Null if it does not hold at `tillAr`.
 * Every person's own `slutaJobbaAlder` is ignored: in each try, everyone works until the year
 * tried. The range must lie inside the plan. With `borsfallVidSlut`, each year is tried with a
 * fall in the markets of that share in that very year, in place of any `borsfall` in the plan.
 */
export function tidigasteSlutaJobbaAr(
  h: Hushall,
  franAr: number,
  tillAr: number,
  borsfallVidSlut?: Rate,
): number | null {
  if (!Number.isInteger(franAr) || !Number.isInteger(tillAr) || franAr > tillAr) {
    throw new RangeError("The year range must be whole numbers with the first not above the last");
  }
  if (franAr < h.startAr || tillAr > h.tillAr) {
    throw new RangeError("The year range must lie inside the plan");
  }
  let earliest: number | null = null;
  for (let ar = tillAr; ar >= franAr; ar -= 1) {
    const candidate: Hushall = {
      ...h,
      personer: h.personer.map((p) => ({ ...p, slutaJobbaAlder: ar - p.fodelsear })),
      ...(borsfallVidSlut === undefined ? {} : { borsfall: { ar, andel: borsfallVidSlut } }),
    };
    if (!projiceraHushall(candidate).result.haller) break;
    earliest = ar;
  }
  return earliest;
}
