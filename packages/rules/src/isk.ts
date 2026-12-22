/**
 * Investeringssparkonto (ISK): schablonintäkt and the deduction for the skattefria grundnivån.
 *
 * Rules: inkomstskattelagen 42 kap. 36-37 §§ and 45-49 §§, as described on Skatteverket's page
 * "Investeringssparkonto (ISK)" (read 2026-12-14). Figures come from the year's data.
 *
 * Rounding:
 * - Shown by Skatteverket's examples (Peter, Johan): the schablonintäkt of an account is rounded
 *   down to whole kronor.
 * - The engine's reading of the law, with no official example to confirm it: each account is
 *   rounded on its own and then summed (36 § is per account, 48 § sums the schablonintäkter);
 *   the kapitalunderlag is not rounded before it is multiplied; the kapitalförsäkring part of
 *   the deduction is rounded down to whole öre. These are listed as unverified in
 *   data/2027/README.md.
 */
import { percentFigure, sekFigure } from "./data";
import {
  addOre,
  addRates,
  applyRate,
  maxRate,
  minOre,
  multiplyRates,
  ore,
  rateFromDecimal,
  rateToString,
  roundToUnit,
  subOre,
  sumOre,
  type Ore,
  type Rate,
} from "./money";
import type { Traced, TraceStep } from "./trace";

const ONE_KRONA = ore(100);
// Structural, not a yearly figure: 42 kap. 37 § defines the kapitalunderlag as "en fjärdedel"
// of the sum of the four quarter values and the deposits.
const A_QUARTER = rateFromDecimal("0.25");

export interface IskKonto {
  /** Market value at the start of each quarter: 1 January, 1 April, 1 July, 1 October. */
  readonly kvartalsvarden: readonly [Ore, Ore, Ore, Ore];
  /**
   * Cash deposits during the year. Transfers from another ISK of one's own do not count, and
   * neither do dividends or interest earned on the account. Securities transferred in (37 §
   * points 3 and 4) are not modelled yet.
   */
  readonly insattningar: Ore;
}

/** Statslåneräntan plus the addition, but never below the floor (42 kap. 36 §). */
export function schablonsatsFran(statslaneranta: Rate, tillagg: Rate, golv: Rate): Rate {
  return maxRate(addRates(statslaneranta, tillagg), golv);
}

/** The rate applied to the kapitalunderlag for the year. */
export function schablonsats(year: number): Traced<Rate> {
  const statslaneranta = percentFigure(year, "statslaneranta.november_aret_fore");
  const tillagg = percentFigure(year, "isk.schablonintakt.tillagg");
  const golv = percentFigure(year, "isk.schablonintakt.golv");
  const result = schablonsatsFran(statslaneranta, tillagg, golv);
  return {
    result,
    trace: [
      {
        kind: "isk.schablonsats",
        year,
        figures: [
          "statslaneranta.november_aret_fore",
          "isk.schablonintakt.tillagg",
          "isk.schablonintakt.golv",
        ],
        inputs: {
          statslaneranta: rateToString(statslaneranta),
          tillagg: rateToString(tillagg),
          golv: rateToString(golv),
        },
        output: rateToString(result),
      },
    ],
  };
}

export interface IskSchablonintakt {
  /** A quarter of the sum of quarter values and deposits, in öre (truncated; for display). */
  readonly kapitalunderlag: Ore;
  /** Rounded down to whole kronor. */
  readonly schablonintakt: Ore;
}

/** Kapitalunderlag and schablonintäkt for one account. */
export function iskSchablonintakt(year: number, konto: IskKonto): Traced<IskSchablonintakt> {
  for (const v of [...konto.kvartalsvarden, konto.insattningar]) {
    if (v < 0) throw new RangeError("Quarter values and deposits cannot be negative");
  }
  const sats = schablonsats(year);
  const summa = addOre(sumOre(konto.kvartalsvarden), konto.insattningar);
  const kapitalunderlag = applyRate(summa, A_QUARTER, "truncate");
  // Computed from the exact sum so that dividing by four loses nothing before rounding.
  const exakt = applyRate(summa, multiplyRates(sats.result, A_QUARTER), "floor");
  const schablonintakt = roundToUnit(exakt, ONE_KRONA, "floor");
  const [q1, q2, q3, q4] = konto.kvartalsvarden;
  const steps: TraceStep[] = [
    {
      kind: "isk.kapitalunderlag",
      year,
      figures: [],
      inputs: { q1, q2, q3, q4, insattningar: konto.insattningar, summa, delat_med: 4 },
      output: kapitalunderlag,
    },
    ...sats.trace,
    {
      kind: "isk.schablonintakt",
      year,
      figures: [],
      inputs: {
        summa,
        delat_med: 4,
        schablonsats: rateToString(sats.result),
        avrundning: "summa / 4 * schablonsats, down to whole kronor",
      },
      output: schablonintakt,
    },
  ];
  return { result: { kapitalunderlag, schablonintakt }, trace: steps };
}

export interface GrundnivaInput {
  /** Schablonintäkt of each ISK the person held during the year. */
  readonly iskSchablonintakter: readonly Ore[];
  /**
   * Underlag for kapitalförsäkring and PEPP under 42 kap. 49 §: value at the start of the year
   * plus premiums, with premiums from the second half of the year at half value. Zero if none.
   */
  readonly kfUnderlag: Ore;
}

export interface GrundnivaAvdrag {
  /**
   * The whole deduction in inkomstslaget kapital. It is set against the person's capital income
   * as a whole, not only against the ISK schablonintäkt.
   */
  readonly avdrag: Ore;
  /** The part of the deduction that comes from ISK (counted first). */
  readonly iskDel: Ore;
  /** The part that comes from kapitalförsäkring and PEPP. */
  readonly kfDel: Ore;
  /** The highest possible deduction for the year: the grundnivå times the schablonsats. */
  readonly hogstaAvdrag: Ore;
}

/**
 * The deduction for the skattefria grundnivån (42 kap. 45-49 §§), per person, across ISK,
 * kapitalförsäkring and PEPP. ISK is counted first.
 *
 * The caller nets `avdrag` against all of the person's capital income for the year. If that
 * leaves a deficit, see `skattereduktionForOutnyttjatGrundnivaavdrag`.
 */
export function skattefriGrundnivaAvdrag(
  year: number,
  input: GrundnivaInput,
): Traced<GrundnivaAvdrag> {
  if (input.kfUnderlag < 0 || input.iskSchablonintakter.some((x) => x < 0)) {
    throw new RangeError("Amounts cannot be negative");
  }
  if (input.iskSchablonintakter.some((x) => x % ONE_KRONA !== 0)) {
    throw new RangeError("An ISK schablonintäkt is in whole kronor; use iskSchablonintakt");
  }
  const sats = schablonsats(year);
  const grundniva = sekFigure(year, "isk.skattefri_grundniva");
  const hogstaAvdrag = applyRate(grundniva, sats.result, "floor");
  const iskSumma = sumOre(input.iskSchablonintakter);
  const kfBelopp = applyRate(input.kfUnderlag, sats.result, "floor");
  const avdrag = minOre(addOre(iskSumma, kfBelopp), hogstaAvdrag);
  const iskDel = minOre(iskSumma, avdrag);
  const kfDel = subOre(avdrag, iskDel);
  return {
    result: { avdrag, iskDel, kfDel, hogstaAvdrag },
    trace: [
      ...sats.trace,
      {
        kind: "isk.grundniva_avdrag",
        year,
        figures: ["isk.skattefri_grundniva"],
        inputs: {
          grundniva,
          schablonsats: rateToString(sats.result),
          hogsta_avdrag: hogstaAvdrag,
          isk_schablonintakter: iskSumma,
          kf_underlag: input.kfUnderlag,
          kf_underlag_x_schablonsats: kfBelopp,
          isk_del: iskDel,
          kf_del: kfDel,
        },
        output: avdrag,
      },
    ],
  };
}

/**
 * Tax on an amount of capital income at the year's rate, assuming the person's net capital
 * income is at least this amount (no deficits or other deductions in kapital to set it against).
 */
export function kapitalskatt(year: number, belopp: Ore): Traced<Ore> {
  if (belopp < 0) throw new RangeError("Amount cannot be negative");
  const skattesats = percentFigure(year, "kapital.skattesats");
  const result = applyRate(belopp, skattesats, "floor");
  return {
    result,
    trace: [
      {
        kind: "kapital.skatt",
        year,
        figures: ["kapital.skattesats"],
        inputs: { belopp, skattesats: rateToString(skattesats) },
        output: result,
      },
    ],
  };
}

export interface IskSkattInput {
  readonly konton: readonly IskKonto[];
  /** Underlag for kapitalförsäkring and PEPP (see `kfKapitalunderlag`). Zero if none. */
  readonly kfUnderlag: Ore;
}

export interface IskSkatt {
  /** Sum of the accounts' kapitalunderlag. */
  readonly kapitalunderlag: Ore;
  /** Sum of the accounts' schablonintäkter. */
  readonly schablonintakt: Ore;
  readonly avdrag: Ore;
  readonly hogstaAvdrag: Ore;
  /** Schablonintäkt minus the deduction, not below zero. */
  readonly kvarAttBeskatta: Ore;
  /**
   * The part of the deduction that is larger than the ISK schablonintäkt (it comes from
   * kapitalförsäkring or PEPP). It lowers other capital income; what it is worth without any
   * is not modelled.
   */
  readonly avdragUtoverSchablonintakt: Ore;
  /** Tax on `kvarAttBeskatta`, assuming no other capital income, losses or interest expenses. */
  readonly skatt: Ore;
}

/**
 * ISK tax for one person and one year: every account's schablonintäkt, the deduction for the
 * skattefria grundnivån and the capital tax on what is left. Assumes the person has no other
 * capital income, losses or interest expenses that year.
 */
export function iskSkatt(year: number, input: IskSkattInput): Traced<IskSkatt> {
  const konton = input.konton.map((konto) => iskSchablonintakt(year, konto));
  const kapitalunderlag = sumOre(konton.map((k) => k.result.kapitalunderlag));
  const schablonintakt = sumOre(konton.map((k) => k.result.schablonintakt));
  const grundniva = skattefriGrundnivaAvdrag(year, {
    iskSchablonintakter: konton.map((k) => k.result.schablonintakt),
    kfUnderlag: input.kfUnderlag,
  });
  const { avdrag, hogstaAvdrag } = grundniva.result;
  const kvarAttBeskatta = subOre(schablonintakt, minOre(avdrag, schablonintakt));
  const avdragUtoverSchablonintakt = subOre(avdrag, minOre(avdrag, schablonintakt));
  const skatt = kapitalskatt(year, kvarAttBeskatta);
  // The schablonsats step is the same in every part; keep the first one only.
  const seen = new Set<string>();
  const trace = [...konton.flatMap((k) => k.trace), ...grundniva.trace].filter((step) => {
    if (step.kind !== "isk.schablonsats") return true;
    if (seen.has(step.kind)) return false;
    seen.add(step.kind);
    return true;
  });
  return {
    result: {
      kapitalunderlag,
      schablonintakt,
      avdrag,
      hogstaAvdrag,
      kvarAttBeskatta,
      avdragUtoverSchablonintakt,
      skatt: skatt.result,
    },
    trace: [
      ...trace,
      {
        kind: "isk.kvar_att_beskatta",
        year,
        figures: [],
        inputs: {
          schablonintakt,
          avdrag,
          avdrag_utover_schablonintakt: avdragUtoverSchablonintakt,
          antagande: "no other capital income, losses or interest expenses",
        },
        output: kvarAttBeskatta,
      },
      ...skatt.trace,
    ],
  };
}

/**
 * Skattereduktion for the part of the grundnivå deduction that no capital income was there to
 * absorb (inkomstskattelagen 67 kap. 10 § second paragraph). It typically arises for a holder
 * of a kapitalförsäkring: the insurer pays the avkastningsskatt, and the holder's deduction
 * becomes a deficit in kapital. The reduction is set against income tax (67 kap. 2 §), so it
 * cannot be larger than `tillgangligSkatt`. Öre are dropped (67 kap. 1 §).
 */
export function skattereduktionForOutnyttjatGrundnivaavdrag(
  year: number,
  outnyttjatAvdrag: Ore,
  tillgangligSkatt: Ore,
): Traced<Ore> {
  if (outnyttjatAvdrag < 0 || tillgangligSkatt < 0) {
    throw new RangeError("Amounts cannot be negative");
  }
  const procent = percentFigure(
    year,
    "kapital.underskott.skattereduktion_for_grundnivaavdrag_procent",
  );
  const beraknad = roundToUnit(applyRate(outnyttjatAvdrag, procent, "floor"), ONE_KRONA, "floor");
  const result = minOre(beraknad, tillgangligSkatt);
  return {
    result,
    trace: [
      {
        kind: "kapital.skattereduktion_underskott",
        year,
        figures: ["kapital.underskott.skattereduktion_for_grundnivaavdrag_procent"],
        inputs: {
          outnyttjat_avdrag: outnyttjatAvdrag,
          procent: rateToString(procent),
          beraknad,
          tillganglig_skatt: tillgangligSkatt,
        },
        output: result,
      },
    ],
  };
}
