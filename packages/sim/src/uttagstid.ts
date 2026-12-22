/**
 * Payout periods for an occupational pension that is paid from a capital over a fixed number
 * of years, and a comparison of what each period means for the plan.
 *
 * This is a simplified model, and the trace says so: the capital earns the given real return
 * while it is paid out, the amount is the same every year in today's money, and the first
 * payment is made at the start of the first year. A real pension company uses its own return
 * and mortality assumptions, and a lifelong payout cannot be computed this way at all: for
 * that, use the amount in the person's own forecast.
 */
import {
  addRates,
  ore,
  rateFromDecimal,
  rateToString,
  type Ore,
  type Rate,
  type Traced,
} from "@frihetsplan/rules";
import { projicera, type Pension, type Plan } from "./projektion";

const ONE = rateFromDecimal("1");

/**
 * The level yearly amount that empties `kapital` in `ar` payments, the first one now, when what
 * is left earns `avkastning` per year. Rounded down to whole öre.
 */
export function annuitetPerAr(kapital: Ore, ar: number, avkastning: Rate): Ore {
  if (!Number.isInteger(ar) || ar < 1) throw new RangeError("The period must be at least one year");
  if (kapital < 0) throw new RangeError("The capital cannot be negative");
  const growth = addRates(ONE, avkastning);
  if (growth.numerator <= 0n) throw new RangeError("The return cannot be -100 % or lower");
  if (avkastning.numerator === 0n) return ore(Number(BigInt(kapital) / BigInt(ar)));

  // With g = 1 + r: payment = K * r * g^(n-1) / (g^n - 1). Both rates are decimals, so put
  // them on one scale s and work in integers: r = R / 10^s, g = G / 10^s.
  const scale = Math.max(growth.scale, avkastning.scale);
  const lift = (rate: Rate): bigint => rate.numerator * 10n ** BigInt(scale - rate.scale);
  const R = lift(avkastning);
  const G = lift(growth);
  const n = BigInt(ar);
  const numerator = BigInt(kapital) * R * G ** (n - 1n);
  const denominator = G ** n - 10n ** (BigInt(scale) * n);
  // Numerator and denominator have the same sign (both negative when the return is negative).
  const payment = numerator / denominator;
  if (payment > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError("Amount out of range");
  return ore(Number(payment));
}

export interface Uttagstid {
  /** Years of payout. */
  readonly ar: number;
  readonly beloppPerAr: Ore;
  /** Everything paid out from this pension over the period, before tax. */
  readonly summaUtbetalt: Ore;
  /** Income tax and fees plus ISK tax, summed over every year of the plan. */
  readonly summaSkatt: Ore;
  readonly haller: boolean;
  readonly forstaUnderskottAr: number | null;
  /** Savings left at the end of the plan. */
  readonly tillgangarVidPlanensSlut: Ore;
}

export interface UttagstidInput {
  readonly namn: string;
  /** The pension capital when the payout starts, in today's money. */
  readonly kapital: Ore;
  readonly franAlder: number;
  /** Real return on the capital during the payout, after fees and avkastningsskatt. */
  readonly avkastning: Rate;
  /** The payout periods to compare, in years. */
  readonly perioder: readonly number[];
}

/**
 * Run the plan once for each payout period of one pension paid from a capital. The plan's own
 * `pensioner` are kept; the compared pension is added to them. Results come back in the order
 * of `perioder`; the caller decides how to sort and must not present one as recommended.
 */
export function jamforUttagstider(plan: Plan, input: UttagstidInput): Traced<Uttagstid[]> {
  const result: Uttagstid[] = [];
  const startAlder = plan.startAr - plan.fodelsear;
  for (const ar of input.perioder) {
    // A payment outside the plan's years would simply vanish from the comparison.
    if (input.franAlder < startAlder || input.franAlder + ar - 1 > plan.tillAlder) {
      throw new RangeError(
        `A payout of ${String(ar)} years from age ${String(input.franAlder)} does not fit inside the plan`,
      );
    }
    const beloppPerAr = annuitetPerAr(input.kapital, ar, input.avkastning);
    const pension: Pension = {
      namn: input.namn,
      franAlder: input.franAlder,
      tillAlder: input.franAlder + ar,
      beloppPerAr,
    };
    const projektion = projicera({ ...plan, pensioner: [...plan.pensioner, pension] }).result;
    const paidYears = projektion.ar.filter(
      (y) => y.alder >= input.franAlder && y.alder < input.franAlder + ar,
    ).length;
    result.push({
      ar,
      beloppPerAr,
      summaUtbetalt: ore(beloppPerAr * paidYears),
      summaSkatt: projektion.summaSkatt,
      haller: projektion.haller,
      forstaUnderskottAr: projektion.forstaUnderskottAr,
      tillgangarVidPlanensSlut: projektion.ar.at(-1)?.tillgangarVidAretsSlut ?? ore(0),
    });
  }
  return {
    result,
    trace: result.map((r) => ({
      kind: "uttagstid.jamforelse",
      year: plan.regelAr,
      figures: [],
      inputs: {
        pension: input.namn,
        kapital: input.kapital,
        fran_alder: input.franAlder,
        uttagstid_ar: r.ar,
        avkastning_under_utbetalning: rateToString(input.avkastning),
        belopp_per_ar: r.beloppPerAr,
        summa_utbetalt: r.summaUtbetalt,
        haller: r.haller,
        tillgangar_vid_planens_slut: r.tillgangarVidPlanensSlut,
        modell: "level amount in today's money, first payment at the start, simplified",
      },
      output: r.summaSkatt,
    })),
  };
}
