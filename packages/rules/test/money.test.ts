// Arithmetic tests for the money primitives (ADR 0003). The amounts and rates here are
// arbitrary test values, not Swedish tax figures.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  addOre,
  applyRate,
  ore,
  oreFromSek,
  rateFromDecimal,
  rateFromPercent,
  rateToString,
  roundToUnit,
  subOre,
  sumOre,
  type RoundingMode,
} from "../src/money";

describe("ore", () => {
  it("accepts safe integers", () => {
    expect(ore(12345)).toBe(12345);
    expect(ore(-5)).toBe(-5);
  });

  it("rejects non-integers and unsafe integers", () => {
    expect(() => ore(1.5)).toThrow();
    expect(() => ore(Number.MAX_SAFE_INTEGER + 1)).toThrow();
    expect(() => ore(Number.NaN)).toThrow();
  });
});

describe("oreFromSek", () => {
  it("parses kronor decimal strings exactly", () => {
    expect(oreFromSek("12345")).toBe(1234500);
    expect(oreFromSek("12.3")).toBe(1230);
    expect(oreFromSek("0.01")).toBe(1);
    expect(oreFromSek("-7.25")).toBe(-725);
  });

  it("rejects more than two decimals and malformed strings", () => {
    for (const bad of ["1.234", "1,5", "1e3", " 1", "", "01", "1.", ".5", "12 000"]) {
      expect(() => oreFromSek(bad), bad).toThrow();
    }
  });
});

describe("add, sub, sum", () => {
  it("adds and subtracts", () => {
    expect(addOre(ore(100), ore(250))).toBe(350);
    expect(subOre(ore(100), ore(250))).toBe(-150);
    expect(sumOre([ore(1), ore(2), ore(3)])).toBe(6);
    expect(sumOre([])).toBe(0);
  });

  it("refuses to leave the safe integer range", () => {
    expect(() => addOre(ore(Number.MAX_SAFE_INTEGER), ore(1))).toThrow();
  });
});

describe("rates", () => {
  it("parses percent and decimal forms to the same exact rate", () => {
    expect(rateToString(rateFromPercent("12.5"))).toBe("0.125");
    expect(rateToString(rateFromDecimal("0.125"))).toBe("0.125");
    expect(rateToString(rateFromPercent("100"))).toBe("1");
    expect(rateToString(rateFromPercent("0.001"))).toBe("0.00001");
  });

  it("is exact where a float is not", () => {
    // 0.1 + 0.2 style problems: 0.07 * 100 is 7.000000000000001 as floats.
    expect(applyRate(ore(100), rateFromDecimal("0.07"), "halfEven")).toBe(7);
    expect(applyRate(ore(1_000_000_000), rateFromPercent("33.33"), "floor")).toBe(333_300_000);
  });
});

describe("applyRate rounding modes", () => {
  // 25 öre * 0.1 = 2.5 öre, and -25 * 0.1 = -2.5 öre
  const tenth = rateFromDecimal("0.1");
  const cases: [RoundingMode, number, number][] = [
    ["floor", 2, -3],
    ["ceil", 3, -2],
    ["truncate", 2, -2],
    ["halfAwayFromZero", 3, -3],
    ["halfEven", 2, -2],
  ];
  for (const [mode, pos, neg] of cases) {
    it(mode, () => {
      expect(applyRate(ore(25), tenth, mode)).toBe(pos);
      expect(applyRate(ore(-25), tenth, mode)).toBe(neg);
    });
  }

  it("halfEven rounds 3.5 up to 4", () => {
    expect(applyRate(ore(35), tenth, "halfEven")).toBe(4);
  });
});

describe("roundToUnit", () => {
  it("rounds to a whole unit in the given direction", () => {
    expect(roundToUnit(ore(12_399), ore(100), "floor")).toBe(12_300);
    expect(roundToUnit(ore(12_301), ore(100), "ceil")).toBe(12_400);
    expect(roundToUnit(ore(-12_301), ore(100), "floor")).toBe(-12_400);
    expect(roundToUnit(ore(12_350), ore(100), "halfEven")).toBe(12_400);
    expect(roundToUnit(ore(12_250), ore(100), "halfEven")).toBe(12_200);
  });

  it("rejects a non-positive unit", () => {
    expect(() => roundToUnit(ore(1), ore(0), "floor")).toThrow();
  });
});

describe("properties", () => {
  const amount = fc.integer({ min: -1e12, max: 1e12 }).map(ore);
  const percent = fc
    .tuple(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 9999 }))
    .map(([w, f]) => rateFromPercent(`${String(w)}.${String(f).padStart(4, "0")}`));

  it("floor <= exact <= ceil, and they differ by at most one öre", () => {
    fc.assert(
      fc.property(amount, percent, (a, r) => {
        const lo = applyRate(a, r, "floor");
        const hi = applyRate(a, r, "ceil");
        return lo <= hi && hi - lo <= 1;
      }),
    );
  });

  it("applying a rate is monotonic in the amount", () => {
    fc.assert(
      fc.property(amount, amount, percent, (a, b, r) => {
        const [x, y] = a <= b ? [a, b] : [b, a];
        return applyRate(x, r, "floor") <= applyRate(y, r, "floor");
      }),
    );
  });
});
