// Several kinds of account in the projection: kapitalförsäkring, an ordinary account with gains
// tax on what is sold, the order of withdrawal, the yearly fee and a fall in the markets. The
// arithmetic is worked by hand; tax amounts on holdings come from @frihetsplan/rules.
import {
  begravningsavgiftssats,
  fondSchablonintakt,
  kfAvkastningsskatt,
  ore,
  oreFromSek,
  rateFromDecimal,
  rateFromPercent,
} from "@frihetsplan/rules";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  jamforUttagsordningar,
  projicera,
  tidigasteSlutaJobbaAlder,
  type Plan,
} from "../src/projektion";
import handA from "./fixtures/konton-hand-A.json" with { type: "json" };

const kr = (s: string) => oreFromSek(s);

/** Retired, 70, no pension and no return: only the accounts move. */
const base: Plan = {
  startAr: 2027,
  regelAr: 2027,
  fodelsear: 1957,
  slutaJobbaAlder: 65,
  tillAlder: 70,
  lonPerAr: ore(0),
  sparandePerAr: ore(0),
  utgifterPerAr: kr("85000"),
  isk: ore(0),
  pensioner: [],
  realAvkastning: rateFromDecimal("0"),
  kommunalSkattesats: rateFromPercent("32"),
  begravningsavgiftssats: begravningsavgiftssats(2027),
};
const year = (plan: Plan) => {
  const row = projicera(plan).result.ar[0];
  if (row === undefined) throw new Error("no rows");
  return row;
};

describe("ordinary account", () => {
  const plan: Plan = {
    ...base,
    af: { varde: kr("100000"), omkostnadsbelopp: kr("50000") },
    uttagsordning: ["af", "isk", "kf"],
  };

  it("sells enough to cover the gains tax: by hand", () => {
    // Schablonintäkt on the funds: 0,4 % of 100 000 = 400; tax 30 % = 120.
    // To take out 85 000 + 120 = 85 120 after tax: half of each krona sold is gain, taxed at
    // 30 %, so 0,85 is left per krona. 85 120 / 0,85 = 100 141,18, more than there is. Selling
    // everything leaves 100 000 - 15 000 = 85 000, so 120 kronor is missing.
    expect(fondSchablonintakt(2027, kr("100000")).result).toBe(kr("400"));
    const row = year(plan);
    expect(row.uttag).toBe(kr("100000"));
    expect(row.kapitalskatt).toBe(kr("15120"));
    expect(row.afVidAretsSlut).toBe(0);
    expect(row.underskott).toBe(kr("120"));
  });

  it("a smaller need sells part of the account, and the cost base shrinks with it", () => {
    // Need 42 380 + 120 = 42 500 after tax; 42 500 / 0,85 = 50 000 sold, 7 500 of it tax.
    const row = year({ ...plan, utgifterPerAr: kr("42380") });
    expect(row.uttag).toBe(kr("50000"));
    expect(row.kapitalskatt).toBe(kr("7620"));
    expect(row.afVidAretsSlut).toBe(kr("50000"));
    expect(row.underskott).toBe(0);
  });

  it("no gain, no tax on the sale", () => {
    const row = year({
      ...plan,
      utgifterPerAr: kr("40000"),
      af: { varde: kr("100000"), omkostnadsbelopp: kr("100000") },
    });
    expect(row.uttag).toBe(kr("40120"));
    expect(row.kapitalskatt).toBe(kr("120"));
  });

  it("savings paid in raise the cost base, so they are not taxed as gain later", () => {
    const working: Plan = {
      ...base,
      fodelsear: 1967,
      slutaJobbaAlder: 61,
      tillAlder: 61,
      lonPerAr: kr("480000"),
      sparandePerAr: kr("100000"),
      utgifterPerAr: kr("50000"),
      sparaI: "af",
      uttagsordning: ["af", "isk", "kf"],
    };
    const [arbetar, slutat] = projicera(working).result.ar;
    expect(arbetar?.afVidAretsSlut).toBe(kr("100000"));
    // The year after: 100 000 with a cost of 100 000. Funds' schablonintäkt 400, tax 120.
    expect(slutat?.uttag).toBe(kr("50120"));
    expect(slutat?.kapitalskatt).toBe(kr("120"));
  });
});

describe("kapitalförsäkring", () => {
  it("pays its avkastningsskatt out of itself, as the rules engine estimates it", () => {
    const skatt = kfAvkastningsskatt(
      2027,
      {
        vardeVidAretsIngang: kr("1000000"),
        premierForstaHalvaret: ore(0),
        premierAndraHalvaret: ore(0),
      },
      { utlandsk: false },
    ).result.skatt;
    const row = year({ ...base, kf: kr("1000000"), uttagsordning: ["kf", "isk", "af"] });
    // 1 000 000 x 3,88 % x 30 % = 11 640, then 85 000 for spending.
    expect(skatt).toBe(kr("11640"));
    expect(row.kapitalskatt).toBe(skatt);
    expect(row.uttag).toBe(kr("85000"));
    expect(row.kfVidAretsSlut).toBe(kr("903360"));
  });

  it("shares the skattefria grundnivån with the ISK", () => {
    // 300 000 in ISK alone is inside the grundnivå: no tax. With 300 000 in a kapitalförsäkring
    // as well, the ISK still gets the deduction first, so the ISK pays nothing.
    const utan = year({ ...base, isk: kr("300000") });
    const med = year({ ...base, isk: kr("300000"), kf: kr("300000") });
    expect(utan.kapitalskatt).toBe(0);
    // Only the kapitalförsäkring's own tax: 300 000 x 3,88 % x 30 % = 3 492.
    expect(med.kapitalskatt).toBe(kr("3492"));
  });
});

describe("kapitalförsäkring and the deduction that nothing uses up", () => {
  // Worked by the calc-reviewer from the law on 2026-12-15 (inkomstskattelagen 42 kap. 45-49 §§
  // and 67 kap. 10 § second paragraph), independently of this code.
  const pensionar: Plan = {
    ...base,
    utgifterPerAr: kr("100000"),
    pensioner: [{ namn: "allman", franAlder: 67, beloppPerAr: kr("240000") }],
    // Unspent pension goes to the ordinary account, so that it does not enter the tax base of
    // the ISK or the kapitalförsäkring and the cases below show one rule at a time.
    sparaI: "af",
  };

  it("a holder with income tax to reduce gets 30 % of the unused deduction back", () => {
    // 1 000 000 in a kapitalförsäkring: the insurer charges 11 640. The holder's deduction is
    // 300 000 x 3,88 % = 11 640 with no capital income to set it against: skattereduktion 3 492.
    const row = year({ ...pensionar, kf: kr("1000000"), uttagsordning: ["kf", "isk", "af"] });
    expect(row.kapitalskatt).toBe(kr("11640"));
    expect(row.skattereduktionKapital).toBe(kr("3492"));
    // The same money in an ISK costs 8 148 in tax: the two are now treated alike.
    const somIsk = year({ ...pensionar, isk: kr("1000000") });
    expect(somIsk.kapitalskatt).toBe(kr("8148"));
    expect(row.kapitalskatt - row.skattereduktionKapital).toBe(somIsk.kapitalskatt);
  });

  it("without income tax there is nothing to reduce", () => {
    const row = year({ ...base, kf: kr("1000000"), uttagsordning: ["kf", "isk", "af"] });
    expect(row.skattereduktionKapital).toBe(0);
  });

  it("the unused deduction shelters gains realised the same year", () => {
    // kf 300 000 (deduction 11 640, of which the funds' schablonintäkt of 2 000 uses 2 000),
    // ordinary account 500 000 that cost 250 000, 300 000 to spend, pension 240 000.
    // Capital surplus = 2 000 + gain - 11 640. Sale needed 112 868,24, gain 56 434,12, capital
    // tax 0,30 x 46 794,12 = 14 038,24, plus the kapitalförsäkring's 3 492: 17 530,24.
    const row = year({
      ...pensionar,
      utgifterPerAr: kr("300000"),
      kf: kr("300000"),
      af: { varde: kr("500000"), omkostnadsbelopp: kr("250000") },
      uttagsordning: ["af", "kf", "isk"],
    });
    expect(Math.abs(row.kapitalskatt - kr("17530.24"))).toBeLessThanOrEqual(2);
    expect(Math.abs(row.uttag - kr("112868.24"))).toBeLessThanOrEqual(2);
    expect(row.skattereduktionKapital).toBe(0);
  });
});

describe("four years by hand, all three account types", () => {
  // Re-derived independently by the calc-reviewer on 2026-12-15 with exact integers: ISK
  // 800 000, kapitalförsäkring 500 000, ordinary account 400 000 that cost 250 000, 180 000 a
  // year to spend, 4 % return, 0,5 % fee, no other income, order: ordinary account, ISK, KF.
  it("every year matches", () => {
    const plan: Plan = {
      ...base,
      tillAlder: 73,
      utgifterPerAr: kr("180000"),
      isk: kr("800000"),
      kf: kr("500000"),
      af: { varde: kr("400000"), omkostnadsbelopp: kr("250000") },
      realAvkastning: rateFromPercent("4"),
      avgift: rateFromPercent("0.5"),
      uttagsordning: ["af", "isk", "kf"],
    };
    const rows = projicera(plan).result.ar;
    expect(rows).toHaveLength(handA.length);
    rows.forEach((y, i) => {
      const h = handA[i];
      if (h === undefined) throw new Error("fixture row missing");
      expect(
        {
          opening: y.tillgangarVidAretsIngang,
          kapitalskatt: y.kapitalskatt,
          uttag: y.uttag,
          isk: y.iskVidAretsSlut,
          kf: y.kfVidAretsSlut,
          af: y.afVidAretsSlut,
          total: y.tillgangarVidAretsSlut,
          underskott: y.underskott,
          cost: y.afOmkostnadsbeloppVidAretsSlut,
        },
        `year ${String(y.ar)}`,
      ).toEqual({
        opening: h.opening,
        kapitalskatt: h.kapitalskatt,
        uttag: h.uttag,
        isk: h.isk,
        kf: h.kf,
        af: h.af,
        total: h.total,
        underskott: h.underskott,
        cost: h.cost,
      });
    });
  });
});

describe("what the accounts hold at the end", () => {
  it("counts the tax still owed on gains left in the ordinary account", () => {
    const plan: Plan = {
      ...base,
      tillAlder: 75,
      utgifterPerAr: kr("60000"),
      isk: kr("600000"),
      af: { varde: kr("600000"), omkostnadsbelopp: kr("200000") },
      realAvkastning: rateFromPercent("3"),
    };
    const [iskForst, afForst] = jamforUttagsordningar(plan);
    if (iskForst === undefined || afForst === undefined) throw new Error("unreachable");
    expect(iskForst.ordning).toEqual(["isk", "af"]);
    // Taking from the ISK first pays less tax during the plan but leaves untaxed gain behind.
    expect(iskForst.summaSkatt).toBeLessThan(afForst.summaSkatt);
    expect(iskForst.latentSkatt).toBeGreaterThan(afForst.latentSkatt);
    expect(iskForst.tillgangarEfterLatentSkatt).toBe(
      iskForst.tillgangarVidPlanensSlut - iskForst.latentSkatt,
    );
  });

  it("rejects an empty ordinary account that has a cost", () => {
    expect(() =>
      projicera({ ...base, af: { varde: ore(0), omkostnadsbelopp: kr("1") } }),
    ).toThrow();
  });
});

describe("tax while money is being paid in", () => {
  it("is paid out of the year's savings, not by selling funds", () => {
    const row = year({
      ...base,
      fodelsear: 1977,
      slutaJobbaAlder: 65,
      tillAlder: 50,
      lonPerAr: kr("600000"),
      sparandePerAr: kr("120000"),
      isk: kr("2000000"),
      af: { varde: kr("1000000"), omkostnadsbelopp: kr("500000") },
      uttagsordning: ["af", "isk", "kf"],
    });
    expect(row.uttag).toBe(0);
    expect(row.afVidAretsSlut).toBe(kr("1000000"));
    expect(row.insattning).toBe(kr("120000") - row.kapitalskatt);
  });
});

describe("order of withdrawal", () => {
  const plan: Plan = {
    ...base,
    utgifterPerAr: kr("50000"),
    isk: kr("200000"),
    kf: kr("200000"),
    af: { varde: kr("200000"), omkostnadsbelopp: kr("100000") },
  };

  it("takes from the first account in the order, then the next", () => {
    const iskForst = year({ ...plan, uttagsordning: ["isk", "kf", "af"] });
    expect(iskForst.iskVidAretsSlut).toBeLessThan(kr("200000"));
    expect(iskForst.afVidAretsSlut).toBe(kr("200000"));
    const afForst = year({ ...plan, uttagsordning: ["af", "isk", "kf"] });
    expect(afForst.afVidAretsSlut).toBeLessThan(kr("200000"));
    expect(afForst.iskVidAretsSlut).toBe(kr("200000"));
    // Selling from the ordinary account realises gain, so more tax this year.
    expect(afForst.kapitalskatt).toBeGreaterThan(iskForst.kapitalskatt);
  });

  it("compares every order of the accounts that hold money", () => {
    const alla = jamforUttagsordningar({ ...plan, tillAlder: 75 });
    expect(alla).toHaveLength(6);
    expect(new Set(alla.map((o) => o.ordning.join())).size).toBe(6);
    const tva = jamforUttagsordningar({ ...plan, kf: ore(0), tillAlder: 75 });
    expect(tva.map((o) => o.ordning)).toEqual([
      ["isk", "af"],
      ["af", "isk"],
    ]);
  });

  it("rejects an order that does not name every account once", () => {
    expect(() => projicera({ ...plan, uttagsordning: ["isk", "isk", "af"] })).toThrow();
  });
});

describe("selling at a loss", () => {
  // Inkomstskattelagen 48 kap. 20 a § and 67 kap. 10 §; the same rules are checked against
  // Skatteverket's calculator in tools/check-rules.
  const plan: Plan = {
    ...base,
    // More than the pension after tax and the account together can cover, so all is sold.
    utgifterPerAr: kr("320000"),
    pensioner: [{ namn: "allman", franAlder: 67, beloppPerAr: kr("240000") }],
    af: { varde: kr("100000"), omkostnadsbelopp: kr("200000") },
    uttagsordning: ["af", "isk", "kf"],
    sparaI: "af",
  };

  it("gives 70 percent of the loss as a deduction and 30 percent of the deficit back: by hand", () => {
    // Everything is sold: 100 000 for holdings that cost 200 000, a loss of 100 000, of which
    // 70 000 is deductible. The funds' schablonintäkt is 400, so the deficit is 69 600 and the
    // skattereduktion 20 880. The 120 of tax on the schablonintäkt is given back.
    const row = year(plan);
    expect(row.uttag).toBe(kr("100000"));
    expect(row.skattereduktionKapital).toBe(kr("20880"));
    expect(row.kapitalskatt).toBe(0);
    // The money comes back at the end of the year and is saved.
    expect(row.insattning).toBe(kr("21000"));
    expect(row.afVidAretsSlut).toBe(kr("21000"));
    expect(row.afOmkostnadsbeloppVidAretsSlut).toBe(kr("21000"));
  });

  it("selling part of the account realises that share of the loss", () => {
    // 50 000 needed beyond the pension after tax would sell part; check the loss share through
    // the reduction: selling half realises 50 000, deductible 35 000.
    const efterSkatt = year({ ...plan, utgifterPerAr: ore(0) }).inkomstEfterSkatt;
    const row = year({ ...plan, utgifterPerAr: ore(efterSkatt + kr("50000") - kr("120")) });
    expect(row.uttag).toBe(kr("50000"));
    // Deficit 35 000 - 400 = 34 600; 30 % = 10 380.
    expect(row.skattereduktionKapital).toBe(kr("10380"));
    expect(row.afOmkostnadsbeloppVidAretsSlut - row.insattning).toBe(kr("100000"));
  });

  it("without income tax to reduce, the loss gives nothing back but the tax on schablonintäkt", () => {
    const row = year({ ...plan, pensioner: [], utgifterPerAr: kr("90000") });
    expect(row.skattereduktionKapital).toBe(0);
    expect(row.kapitalskatt).toBe(0);
  });
});

describe("fee and a fall in the markets", () => {
  it("the fee comes off the return", () => {
    const row = year({
      ...base,
      utgifterPerAr: ore(0),
      isk: kr("100000"),
      realAvkastning: rateFromPercent("5"),
      avgift: rateFromPercent("1"),
    });
    expect(row.iskVidAretsSlut).toBe(kr("104000"));
  });

  it("a fall hits every account at the start of that year only", () => {
    const plan: Plan = {
      ...base,
      tillAlder: 71,
      utgifterPerAr: ore(0),
      isk: kr("100000"),
      kf: ore(0),
      borsfall: { alder: 70, andel: rateFromPercent("30") },
    };
    const [a70, a71] = projicera(plan).result.ar;
    expect(a70?.tillgangarVidAretsIngang).toBe(kr("70000"));
    expect(a71?.tillgangarVidAretsIngang).toBe(kr("70000"));
    expect(() =>
      projicera({ ...plan, borsfall: { alder: 70, andel: rateFromPercent("130") } }),
    ).toThrow();
  });
});

describe("earliest age when holding is not monotonic", () => {
  it("reports the age from which every later age holds, not an early age that happens to work", () => {
    // Pension paid while the person still works is not saved in this model, so stopping at 60
    // to 66 holds here while stopping later does not (the calc-reviewer's counterexample).
    const plan: Omit<Plan, "slutaJobbaAlder"> = {
      ...base,
      fodelsear: 1967,
      tillAlder: 90,
      lonPerAr: kr("480000"),
      utgifterPerAr: kr("200000"),
      isk: kr("100000"),
      pensioner: [
        { namn: "tjanstepension", franAlder: 60, tillAlder: 70, beloppPerAr: kr("900000") },
        { namn: "allman", franAlder: 67, beloppPerAr: kr("150000") },
      ],
    };
    expect(projicera({ ...plan, slutaJobbaAlder: 60 }).result.haller).toBe(true);
    expect(projicera({ ...plan, slutaJobbaAlder: 72 }).result.haller).toBe(false);
    expect(tidigasteSlutaJobbaAlder(plan, 60, 72)).toBeNull();
  });
});

describe("earliest age with a fall in the markets the year the person stops", () => {
  it("is never earlier than without the fall", () => {
    const plan: Omit<Plan, "slutaJobbaAlder"> = {
      ...base,
      fodelsear: 1972,
      tillAlder: 90,
      lonPerAr: kr("540000"),
      sparandePerAr: kr("90000"),
      utgifterPerAr: kr("300000"),
      isk: kr("2500000"),
      pensioner: [{ namn: "allman", franAlder: 67, beloppPerAr: kr("240000") }],
      realAvkastning: rateFromPercent("3.5"),
    };
    const utan = tidigasteSlutaJobbaAlder(plan, 55, 75);
    const med = tidigasteSlutaJobbaAlder(plan, 55, 75, rateFromPercent("30"));
    expect(utan).not.toBeNull();
    expect(med).not.toBeNull();
    expect(med ?? 0).toBeGreaterThanOrEqual(utan ?? 0);
  });
});

describe("properties", () => {
  it("nothing goes negative, and the parts add up, for any mix of accounts and any order", () => {
    const amount = fc.integer({ min: 0, max: 3_000_000 }).map((k) => ore(k * 100));
    const orders = fc.constantFrom<Plan["uttagsordning"]>(
      ["isk", "kf", "af"],
      ["af", "kf", "isk"],
      ["kf", "af", "isk"],
    );
    fc.assert(
      fc.property(
        amount,
        amount,
        amount,
        fc.integer({ min: 0, max: 100 }),
        orders,
        (isk, kf, af, cost, ordning) => {
          const r = projicera({
            ...base,
            tillAlder: 80,
            utgifterPerAr: kr("150000"),
            isk,
            kf,
            af: { varde: af, omkostnadsbelopp: ore(Math.floor((af * cost) / 10000) * 100) },
            realAvkastning: rateFromPercent("2"),
            ...(ordning === undefined ? {} : { uttagsordning: ordning }),
          }).result;
          return r.ar.every(
            (y) =>
              y.iskVidAretsSlut >= 0 &&
              y.kfVidAretsSlut >= 0 &&
              y.afVidAretsSlut >= 0 &&
              y.tillgangarVidAretsSlut ===
                y.iskVidAretsSlut + y.kfVidAretsSlut + y.afVidAretsSlut &&
              y.kapitalskatt >= 0 &&
              y.underskott >= 0,
          );
        },
      ),
      { numRuns: 40 },
    );
  });
});
