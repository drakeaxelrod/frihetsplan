// ISK worked examples from Skatteverket's page "Investeringssparkonto (ISK)", read 2026-12-14.
// https://www.skatteverket.se/privat/skatter/vardepapper/investeringssparkontoisk.4.5fc8c94513259a4ba1d800037851.html
// The examples on the page are for income year 2026 (inkomstdeklarationen 2027). The page gives
// schablonintäkt and deduction amounts; it states no tax amount in kronor for any example.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  iskSchablonintakt,
  iskSkatt,
  kapitalskatt,
  schablonsats,
  schablonsatsFran,
  skattefriGrundnivaAvdrag,
  skattereduktionForOutnyttjatGrundnivaavdrag,
} from "../src/isk";
import { addOre, ore, oreFromSek, rateFromPercent, rateToString, subOre } from "../src/money";
import { figuresUsed } from "../src/trace";

const kr = (s: string) => oreFromSek(s);

describe("schablonsats", () => {
  it('2026: "procentsatsen för inkomstår 2026 är 3,55 procent (2,55 procent + 1 procentenhet)"', () => {
    expect(rateToString(schablonsats(2026).result)).toBe("0.0355");
  });

  it('2027: "schablonintäkten för inkomståret 2027 blir 3,88 procent av kapitalunderlaget"', () => {
    expect(rateToString(schablonsats(2027).result)).toBe("0.0388");
  });
});

describe("Skatteverket's example: Peter (income year 2026)", () => {
  // Quarter values 0, 42 000, 43 000 and 65 000 kronor; deposits 60 000 kronor.
  // "210 000 kronor ÷ 4 = 52 500 kronor." "52 500 kronor × 3,55 procent = 1 863,75 kronor
  // avrundat nedåt till 1 863 kronor"
  const peter = iskSchablonintakt(2026, {
    kvartalsvarden: [kr("0"), kr("42000"), kr("43000"), kr("65000")],
    insattningar: kr("60000"),
  });

  it("kapitalunderlag is 52 500 kronor", () => {
    expect(peter.result.kapitalunderlag).toBe(kr("52500"));
  });

  it("schablonintäkt is 1 863 kronor, rounded down", () => {
    expect(peter.result.schablonintakt).toBe(kr("1863"));
  });

  it('"får han automatiskt avdrag i kapital med samma belopp som schablonintäkten"', () => {
    const avdrag = skattefriGrundnivaAvdrag(2026, {
      iskSchablonintakter: [peter.result.schablonintakt],
      kfUnderlag: ore(0),
    });
    expect(avdrag.result.avdrag).toBe(kr("1863"));
    // "Peter betalar därför ingen skatt på schablonintäkten."
    const kvar = subOre(peter.result.schablonintakt, avdrag.result.avdrag);
    expect(kvar).toBe(0);
    expect(kapitalskatt(2026, kvar).result).toBe(0);
  });

  it("carries a trace naming the figures it used", () => {
    expect(figuresUsed(peter.trace)).toEqual([
      "statslaneranta.november_aret_fore",
      "isk.schablonintakt.tillagg",
      "isk.schablonintakt.golv",
    ]);
  });
});

// A whole-year account with a constant value has that value as its kapitalunderlag.
const constantAccount = (value: string) =>
  iskSchablonintakt(2026, {
    kvartalsvarden: [kr(value), kr(value), kr(value), kr(value)],
    insattningar: ore(0),
  });

describe("Skatteverket's examples: the deduction in inkomstdeklarationen 2027", () => {
  it('highest deduction: "högst 10 650 kronor ... (300 000 kronor × 3,55 procent)"', () => {
    const r = skattefriGrundnivaAvdrag(2026, { iskSchablonintakter: [], kfUnderlag: ore(0) });
    expect(r.result.hogstaAvdrag).toBe(kr("10650"));
  });

  it("Anna: kapitalunderlag 350 000, schablonintäkt 12 425, deduction 10 650", () => {
    const anna = constantAccount("350000");
    expect(anna.result.kapitalunderlag).toBe(kr("350000"));
    expect(anna.result.schablonintakt).toBe(kr("12425"));
    const avdrag = skattefriGrundnivaAvdrag(2026, {
      iskSchablonintakter: [anna.result.schablonintakt],
      kfUnderlag: ore(0),
    });
    expect(avdrag.result.avdrag).toBe(kr("10650"));
    expect(avdrag.result.iskDel).toBe(kr("10650"));
    expect(avdrag.result.kfDel).toBe(0);
  });

  it("Amir: kapitalunderlag 250 000, schablonintäkt 8 875, deduction 8 875", () => {
    const amir = constantAccount("250000");
    expect(amir.result.schablonintakt).toBe(kr("8875"));
    const avdrag = skattefriGrundnivaAvdrag(2026, {
      iskSchablonintakter: [amir.result.schablonintakt],
      kfUnderlag: ore(0),
    });
    expect(avdrag.result.avdrag).toBe(kr("8875"));
  });

  it("Johan: ISK 75 000 gives 2 662, foreign KF underlag 50 000 gives 1 775, total 4 437", () => {
    const johan = constantAccount("75000");
    expect(johan.result.schablonintakt).toBe(kr("2662"));
    const avdrag = skattefriGrundnivaAvdrag(2026, {
      iskSchablonintakter: [johan.result.schablonintakt],
      kfUnderlag: kr("50000"),
    });
    expect(avdrag.result.avdrag).toBe(kr("4437"));
    expect(avdrag.result.iskDel).toBe(kr("2662"));
    expect(avdrag.result.kfDel).toBe(kr("1775"));
  });
});

// The cases below have no official worked example. They pin down the engine's reading of the
// law (42 kap. 36, 37 and 48 §§) so that a change in behaviour is noticed. See the rounding
// notes at the top of src/isk.ts and "Unverified" in data/2027/README.md.
describe("engine's reading of the law, no official example", () => {
  const avdrag2026 = (isk: string[], kf: string) =>
    skattefriGrundnivaAvdrag(2026, {
      iskSchablonintakter: isk.map((v) => constantAccount(v).result.schablonintakt),
      kfUnderlag: kr(kf),
    }).result;

  it("ISK and kapitalförsäkring together above the grundnivå: capped, ISK counted first", () => {
    const r = avdrag2026(["250000"], "100000");
    expect(r.avdrag).toBe(kr("10650"));
    expect(r.iskDel).toBe(kr("8875"));
    expect(r.kfDel).toBe(kr("1775"));
  });

  it("the deduction is set against all capital income, including the KF part", () => {
    // Johan's accounts plus 5 000 kronor of other capital income:
    // 2 662 + 5 000 - 4 437 = 3 225 kronor left, 30 % of that is 967,50 kronor.
    const r = avdrag2026(["75000"], "50000");
    const kvar = subOre(addOre(kr("2662"), kr("5000")), r.avdrag);
    expect(kvar).toBe(kr("3225"));
    expect(kapitalskatt(2026, kvar).result).toBe(kr("967.50"));
  });

  it("kapitalförsäkring only", () => {
    const r = avdrag2026([], "200000");
    expect(r.avdrag).toBe(kr("7100"));
    expect(r.iskDel).toBe(0);
    expect(r.kfDel).toBe(kr("7100"));
  });

  it("at and just above the grundnivå", () => {
    const left = (value: string) => {
      const konto = constantAccount(value).result.schablonintakt;
      const r = skattefriGrundnivaAvdrag(2026, {
        iskSchablonintakter: [konto],
        kfUnderlag: ore(0),
      });
      return subOre(konto, r.result.avdrag);
    };
    expect(left("300000")).toBe(0);
    expect(left("300001")).toBe(0); // 10 650,0355 rounds down to 10 650
    expect(left("300100")).toBe(kr("3")); // 10 653,55 rounds down to 10 653
  });

  it("several accounts are rounded one by one and then summed", () => {
    // 100 020 x 3,55 % = 3 550,71, down to 3 550 per account.
    const r = avdrag2026(["100020", "100020"], "0");
    expect(r.avdrag).toBe(kr("7100"));
  });

  it("the kapitalunderlag is not rounded before it is multiplied", () => {
    // 112 679 / 4 = 28 169,75; x 3,55 % = 1 000,03, down to 1 000.
    const konto = iskSchablonintakt(2026, {
      kvartalsvarden: [kr("112679"), ore(0), ore(0), ore(0)],
      insattningar: ore(0),
    });
    expect(konto.result.kapitalunderlag).toBe(kr("28169.75"));
    expect(konto.result.schablonintakt).toBe(kr("1000"));
  });

  it("the kapitalförsäkring part is rounded down to whole öre", () => {
    // 50 010 x 3,55 % = 1 775,355
    expect(avdrag2026([], "50010").kfDel).toBe(kr("1775.35"));
  });

  it("2027: the highest deduction follows from 300 000 kronor x 3,88 %", () => {
    // Skatteverket had not published the 2027 amount on 2026-12-14; this is derived.
    const r = skattefriGrundnivaAvdrag(2027, { iskSchablonintakter: [], kfUnderlag: ore(0) });
    expect(r.result.hogstaAvdrag).toBe(kr("11640"));
  });

  it("rejects an ISK schablonintäkt that is not in whole kronor", () => {
    expect(() =>
      skattefriGrundnivaAvdrag(2026, { iskSchablonintakter: [kr("123.45")], kfUnderlag: ore(0) }),
    ).toThrow(/whole kronor/);
  });
});

describe("iskSkatt: the whole calculation for a year", () => {
  const whole = (value: string) =>
    ({
      kvartalsvarden: [kr(value), kr(value), kr(value), kr(value)],
      insattningar: ore(0),
    }) as const;

  it("Anna (Skatteverket, 2026): 12 425 minus 10 650 leaves 1 775; 30 % is 532,50", () => {
    // The page gives the schablonintäkt and the deduction; the last two amounts follow.
    const r = iskSkatt(2026, { konton: [whole("350000")], kfUnderlag: ore(0) });
    expect(r.result.schablonintakt).toBe(kr("12425"));
    expect(r.result.avdrag).toBe(kr("10650"));
    expect(r.result.kvarAttBeskatta).toBe(kr("1775"));
    expect(r.result.skatt).toBe(kr("532.50"));
    expect(r.trace.filter((s) => s.kind === "isk.schablonsats")).toHaveLength(1);
  });

  it("Johan (Skatteverket, 2026): the deduction is larger than the ISK schablonintäkt", () => {
    const r = iskSkatt(2026, { konton: [whole("75000")], kfUnderlag: kr("50000") });
    expect(r.result.avdrag).toBe(kr("4437"));
    expect(r.result.kvarAttBeskatta).toBe(0);
    expect(r.result.avdragUtoverSchablonintakt).toBe(kr("1775"));
    expect(r.result.skatt).toBe(0);
  });

  it("no accounts gives zero", () => {
    const r = iskSkatt(2027, { konton: [], kfUnderlag: ore(0) });
    expect(r.result.skatt).toBe(0);
    expect(r.result.hogstaAvdrag).toBe(kr("11640"));
  });
});

describe("skattereduktion when the deduction is not used up", () => {
  // Inkomstskattelagen 67 kap. 10 § second paragraph: 30 percent of the part of the deficit
  // that corresponds to the deduction. A holder of 1 000 000 kronor in a kapitalförsäkring in
  // 2027 has a deduction of 300 000 x 3,88 % = 11 640 and no capital income to set it against.
  it("30 percent of the unused deduction, in whole kronor", () => {
    expect(skattereduktionForOutnyttjatGrundnivaavdrag(2027, kr("11640"), kr("38830")).result).toBe(
      kr("3492"),
    );
    expect(
      skattereduktionForOutnyttjatGrundnivaavdrag(2027, kr("1775.35"), kr("38830")).result,
    ).toBe(kr("532"));
  });

  it("cannot exceed the income tax it is set against", () => {
    expect(skattereduktionForOutnyttjatGrundnivaavdrag(2027, kr("11640"), kr("1000")).result).toBe(
      kr("1000"),
    );
    expect(skattereduktionForOutnyttjatGrundnivaavdrag(2027, kr("11640"), ore(0)).result).toBe(0);
  });
});

describe("schablonsatsFran", () => {
  // Arbitrary rates to exercise the floor; in 2026 and 2027 the floor does not bind.
  const p = rateFromPercent;
  it("uses the floor when statslåneräntan plus the addition is below it", () => {
    expect(rateToString(schablonsatsFran(p("0.10"), p("1"), p("1.25")))).toBe("0.0125");
    expect(rateToString(schablonsatsFran(p("-0.30"), p("1"), p("1.25")))).toBe("0.0125");
  });
  it("uses statslåneräntan plus the addition at or above the floor", () => {
    expect(rateToString(schablonsatsFran(p("0.25"), p("1"), p("1.25")))).toBe("0.0125");
    expect(rateToString(schablonsatsFran(p("0.26"), p("1"), p("1.25")))).toBe("0.0126");
  });
});

describe("income year 2027", () => {
  it('effective rate: "din skatt blir 1,164 procent (30 procent × 3,88 procent)"', () => {
    // The kronor amounts are our own arithmetic from that sentence, not a published example:
    // 1,164 % of 1 000 000 kronor of kapitalunderlag is 11 640 kronor, before the grundnivå.
    const konto = iskSchablonintakt(2027, {
      kvartalsvarden: [kr("1000000"), kr("1000000"), kr("1000000"), kr("1000000")],
      insattningar: ore(0),
    });
    expect(konto.result.schablonintakt).toBe(kr("38800"));
    expect(kapitalskatt(2027, konto.result.schablonintakt).result).toBe(kr("11640"));
  });
});

describe("properties", () => {
  const amount = fc.integer({ min: 0, max: 1e11 }).map(ore);
  const wholeKronor = fc.integer({ min: 0, max: 1e9 }).map((k) => ore(k * 100));
  const year = fc.constantFrom(2026, 2027);

  it("the deduction never exceeds the cap or the amounts it is based on", () => {
    fc.assert(
      fc.property(year, fc.array(wholeKronor, { maxLength: 4 }), amount, (y, isk, kf) => {
        const r = skattefriGrundnivaAvdrag(y, { iskSchablonintakter: isk, kfUnderlag: kf }).result;
        return r.avdrag >= 0 && r.avdrag <= r.hogstaAvdrag && r.iskDel + r.kfDel === r.avdrag;
      }),
    );
  });

  it("schablonintäkt is whole kronor, never negative, and grows with the account", () => {
    fc.assert(
      fc.property(year, amount, amount, (y, a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        const at = (v: typeof a) =>
          iskSchablonintakt(y, { kvartalsvarden: [v, v, v, v], insattningar: ore(0) }).result
            .schablonintakt;
        return at(lo) % 100 === 0 && at(lo) >= 0 && at(lo) <= at(hi);
      }),
    );
  });

  it("rejects negative inputs", () => {
    expect(() =>
      iskSchablonintakt(2027, {
        kvartalsvarden: [ore(-1), ore(0), ore(0), ore(0)],
        insattningar: ore(0),
      }),
    ).toThrow();
  });
});
