// Inkomstslaget kapital. Worked example from Skatteverket's page "Kvittning och kvotering", read
// 2026-12-14: "I det här exemplet blir den avdragsgilla förlusten 1 372 kronor (1 960 kronor × 70
// procent)." "Skattereduktionen blir 411 kronor (1 372 kronor × 30 procent)."
// https://www.skatteverket.se/privat/skatter/vardepapper/deklareraaktierochovrigavardepapper/kvittningochkvotering.4.7be5268414bea0646945a21.html
// The other cases follow the law text (inkomstskattelagen 48 kap. 20-20 a §§, 67 kap. 10 §) and
// are checked against Skatteverket's calculator by tools/check-rules.
import { describe, expect, it } from "vitest";
import { kapitalbeskattning } from "../src/kapital";
import { ore, oreFromSek } from "../src/money";

const kr = (s: string) => oreFromSek(s);
const input = {
  schablonintakter: ore(0),
  vinster: ore(0),
  forluster: ore(0),
  grundnivaAvdrag: ore(0),
  tillgangligSkatt: kr("1000000"),
};

describe("kapitalbeskattning", () => {
  it("Skatteverket: a loss of 1 960 gives a deduction of 1 372 and a reduction of 411", () => {
    const r = kapitalbeskattning(2026, { ...input, forluster: kr("1960") }).result;
    expect(r.forlustavdrag).toBe(kr("1372"));
    expect(r.underskott).toBe(kr("1372"));
    expect(r.skattereduktion).toBe(kr("411"));
    expect(r.skatt).toBe(0);
  });

  it("a loss is set against gains in full before anything is reduced to 70 percent", () => {
    const r = kapitalbeskattning(2027, {
      ...input,
      vinster: kr("50000"),
      forluster: kr("30000"),
    }).result;
    expect(r.kvittadForlust).toBe(kr("30000"));
    expect(r.forlustavdrag).toBe(0);
    expect(r.overskott).toBe(kr("20000"));
    expect(r.skatt).toBe(kr("6000"));
  });

  it("a loss larger than the gains: 70 percent of the rest lowers other capital income", () => {
    // Gains 10 000, losses 40 000: 30 000 left, 21 000 deductible, against 25 000 of
    // schablonintäkt: 4 000 taxed.
    const r = kapitalbeskattning(2027, {
      ...input,
      schablonintakter: kr("25000"),
      vinster: kr("10000"),
      forluster: kr("40000"),
    }).result;
    expect(r.forlustavdrag).toBe(kr("21000"));
    expect(r.overskott).toBe(kr("4000"));
    expect(r.skatt).toBe(kr("1200"));
  });

  it("a deficit above the limit gets the lower rate on the part above", () => {
    // Loss 300 000: deductible 210 000. 30 % of 100 000 plus 21 % of 110 000 = 53 100.
    const r = kapitalbeskattning(2027, { ...input, forluster: kr("300000") }).result;
    expect(r.underskott).toBe(kr("210000"));
    expect(r.skattereduktion).toBe(kr("53100"));
  });

  it("the part of a deficit that comes from the grundnivå deduction always gets the higher rate", () => {
    // Deduction 11 640 with nothing to set it against, and a loss of 300 000 on top:
    // 30 % of 11 640 + 30 % of 100 000 + 21 % of 110 000 = 56 592.
    const r = kapitalbeskattning(2027, {
      ...input,
      forluster: kr("300000"),
      grundnivaAvdrag: kr("11640"),
    }).result;
    expect(r.skattereduktion).toBe(kr("56592"));
  });

  it("the reduction cannot exceed the income tax it is set against", () => {
    const r = kapitalbeskattning(2027, {
      ...input,
      forluster: kr("300000"),
      tillgangligSkatt: kr("5000"),
    });
    expect(r.result.skattereduktion).toBe(kr("5000"));
    expect(r.trace[0]?.inputs["skattereduktion_beraknad"]).toBe(kr("53100"));
  });

  it("rejects negative amounts", () => {
    expect(() => kapitalbeskattning(2027, { ...input, vinster: ore(-1) })).toThrow();
  });
});
