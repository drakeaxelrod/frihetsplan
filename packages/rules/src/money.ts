/**
 * Money primitives. See docs/decisions/0003-money-representation.md.
 *
 * - Amounts are `Ore`: a safe integer number of öre, branded so a plain number cannot be passed
 *   by accident.
 * - Rates are `Rate`: an exact decimal (integer numerator over a power of ten), parsed from the
 *   decimal strings in the rules data. Never a float.
 * - Every operation that can produce a fraction of an öre takes an explicit `RoundingMode`.
 */

declare const oreBrand: unique symbol;
export type Ore = number & { readonly [oreBrand]: true };

export interface Rate {
  /** The rate is numerator / 10^scale. */
  readonly numerator: bigint;
  readonly scale: number;
}

export type RoundingMode = "floor" | "ceil" | "truncate" | "halfAwayFromZero" | "halfEven";

const DECIMAL = /^-?(0|[1-9]\d*)(\.\d+)?$/;

export function isDecimalString(s: string): boolean {
  return DECIMAL.test(s);
}

export function ore(n: number): Ore {
  if (!Number.isSafeInteger(n)) {
    throw new RangeError(`Not a safe integer amount of öre: ${String(n)}`);
  }
  return n as Ore;
}

/** Parse a kronor amount written as a decimal string ("12345", "12.30") into öre. */
export function oreFromSek(s: string): Ore {
  const { numerator, scale } = parseDecimal(s);
  if (scale > 2) {
    throw new RangeError(`More than two decimals in a kronor amount: ${s}`);
  }
  return fromBigint(numerator * 10n ** BigInt(2 - scale));
}

export function addOre(a: Ore, b: Ore): Ore {
  return ore(a + b);
}

export function subOre(a: Ore, b: Ore): Ore {
  return ore(a - b);
}

export function sumOre(amounts: readonly Ore[]): Ore {
  return amounts.reduce<Ore>((acc, x) => addOre(acc, x), ore(0));
}

/** A rate written as a plain decimal: "0.125" is 12.5 %. */
export function rateFromDecimal(s: string): Rate {
  return parseDecimal(s);
}

/** A rate written as a percentage, as Swedish sources print them: "12.5" is 12.5 %. */
export function rateFromPercent(s: string): Rate {
  const { numerator, scale } = parseDecimal(s);
  return normalise({ numerator, scale: scale + 2 });
}

export function rateToString(r: Rate): string {
  const negative = r.numerator < 0n;
  const digits = (negative ? -r.numerator : r.numerator).toString().padStart(r.scale + 1, "0");
  const whole = digits.slice(0, digits.length - r.scale);
  const frac = digits.slice(digits.length - r.scale);
  return `${negative ? "-" : ""}${whole}${frac ? `.${frac}` : ""}`;
}

export function addRates(a: Rate, b: Rate): Rate {
  const scale = Math.max(a.scale, b.scale);
  const lift = (r: Rate): bigint => r.numerator * 10n ** BigInt(scale - r.scale);
  return normalise({ numerator: lift(a) + lift(b), scale });
}

export function multiplyRates(a: Rate, b: Rate): Rate {
  return normalise({ numerator: a.numerator * b.numerator, scale: a.scale + b.scale });
}

/** Negative if a < b, zero if equal, positive if a > b. */
export function compareRates(a: Rate, b: Rate): number {
  const scale = Math.max(a.scale, b.scale);
  const lift = (r: Rate): bigint => r.numerator * 10n ** BigInt(scale - r.scale);
  const d = lift(a) - lift(b);
  return d < 0n ? -1 : d > 0n ? 1 : 0;
}

export function maxRate(a: Rate, b: Rate): Rate {
  return compareRates(a, b) >= 0 ? a : b;
}

export function subtractRates(a: Rate, b: Rate): Rate {
  return addRates(a, { numerator: -b.numerator, scale: b.scale });
}

export function minRate(a: Rate, b: Rate): Rate {
  return compareRates(a, b) <= 0 ? a : b;
}

/**
 * An amount as an exact decimal number of öre, for calculations whose intermediate values
 * have fractions of an öre. Convert back with `oreFromDecimal` and an explicit rounding mode.
 */
export function decimalFromOre(amount: Ore): Rate {
  return { numerator: BigInt(amount), scale: 0 };
}

export function oreFromDecimal(amount: Rate, mode: RoundingMode): Ore {
  return fromBigint(divRound(amount.numerator, 10n ** BigInt(amount.scale), mode));
}

export function maxOre(a: Ore, b: Ore): Ore {
  return a >= b ? a : b;
}

export function minOre(a: Ore, b: Ore): Ore {
  return a <= b ? a : b;
}

/** amount * rate, rounded to whole öre with the given mode. */
export function applyRate(amount: Ore, rate: Rate, mode: RoundingMode): Ore {
  return fromBigint(divRound(BigInt(amount) * rate.numerator, 10n ** BigInt(rate.scale), mode));
}

/** amount * numerator / denominator for whole numbers (for example a share of a holding). */
export function multiplyDivideOre(
  amount: Ore,
  numerator: number,
  denominator: number,
  mode: RoundingMode,
): Ore {
  if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new RangeError("Numerator and denominator must be whole numbers, denominator positive");
  }
  return fromBigint(divRound(BigInt(amount) * BigInt(numerator), BigInt(denominator), mode));
}

/** Round an amount to a whole multiple of `unit` (for example 100 kr = ore(10000)). */
export function roundToUnit(amount: Ore, unit: Ore, mode: RoundingMode): Ore {
  if (unit <= 0) {
    throw new RangeError(`Rounding unit must be positive: ${String(unit)}`);
  }
  const u = BigInt(unit);
  return fromBigint(divRound(BigInt(amount), u, mode) * u);
}

/** n / d rounded to an integer, d > 0. */
function divRound(n: bigint, d: bigint, mode: RoundingMode): bigint {
  const q = n / d; // truncates toward zero
  const r = n % d; // same sign as n
  if (r === 0n) return q;
  const negative = n < 0n;
  switch (mode) {
    case "truncate":
      return q;
    case "floor":
      return negative ? q - 1n : q;
    case "ceil":
      return negative ? q : q + 1n;
    case "halfAwayFromZero":
    case "halfEven": {
      const twice = 2n * (negative ? -r : r);
      const away = negative ? q - 1n : q + 1n;
      if (twice > d) return away;
      if (twice < d) return q;
      if (mode === "halfAwayFromZero") return away;
      return q % 2n === 0n ? q : away;
    }
  }
}

function parseDecimal(s: string): Rate {
  if (!DECIMAL.test(s)) {
    throw new SyntaxError(`Not a decimal string: "${s}"`);
  }
  const [whole = "", frac = ""] = s.split(".");
  return normalise({ numerator: BigInt(whole + frac), scale: frac.length });
}

function normalise(r: Rate): Rate {
  let { numerator, scale } = r;
  while (scale > 0 && numerator % 10n === 0n) {
    numerator /= 10n;
    scale -= 1;
  }
  return { numerator, scale };
}

function fromBigint(n: bigint): Ore {
  if (n > BigInt(Number.MAX_SAFE_INTEGER) || n < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new RangeError(`Amount out of safe range: ${n.toString()} öre`);
  }
  return ore(Number(n));
}
