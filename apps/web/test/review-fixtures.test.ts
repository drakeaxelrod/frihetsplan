// Two fixtures from the review of 2026-12-17 (docs/research/handoff-2026-12.md), pinned so that
// a change in the model shows up as a failed expectation and is looked at on purpose. They are
// regression values for the 2027 rules, not figures from an official source: when the rules
// year or the model changes for a known reason, update them in the same change and say why.
import { kommuner } from "@frihetsplan/rules";
import { projiceraHushall } from "@frihetsplan/sim";
import { describe, expect, it } from "vitest";
import { EXEMPEL_AVSTAMNINGAR, exempelplan } from "../lib/exempel";
import {
  frihetskurva,
  hallbarhetskarta,
  hogstaSparande,
  loneutrymme,
  medSparande,
  sparkravForAr,
  sparutrymme,
  tidigasteAr,
  vadHanderOm,
  varianter,
} from "../lib/malbild";
import {
  tolka,
  tomPerson,
  tomPlan,
  type PensionData,
  type PersonData,
  type PlanData,
} from "../lib/plan";
import { hushallMedAvstamning } from "../lib/uppfoljning";

const AR = 2027;

describe("the planner fixture: born 1984, Malmö, stop at 60", () => {
  const plan: PlanData = {
    ...tomPlan(),
    kommun: kommuner(AR).find((k) => k.namn === "MALMÖ")?.kod ?? "",
    utgifter: "23000",
    horisont: "95",
    personer: [
      {
        ...tomPerson(),
        fodelsear: "1984",
        lon: "50000",
        sparande: "9000",
        slutaVid: "60",
        isk: "850000",
        pensioner: [
          { id: "p1", typ: "allman", franAlder: "69", tillAlder: "", perManad: "20000", avtal: "" },
        ],
      },
    ],
  };
  const t = tolka(plan, AR);
  if (!t.ok) throw new Error(t.saknas.join(", "));
  const [forsiktig, mellan, gynnsam] = t.plan.avkastning.map((realAvkastning) => ({
    ...t.plan.hushall,
    realAvkastning,
  }));
  if (!forsiktig || !mellan || !gynnsam) throw new Error("three assumptions");

  it("gives the earliest years 2041, 2044 and 2048", () => {
    expect([gynnsam, mellan, forsiktig].map(tidigasteAr)).toEqual([2041, 2044, 2048]);
  });
  it("stopping at 60 holds to 2079 except with the careful return, which runs out in 2058", () => {
    expect(projiceraHushall(gynnsam).result.forstaUnderskottAr).toBeNull();
    expect(projiceraHushall(mellan).result.forstaUnderskottAr).toBeNull();
    expect(projiceraHushall(forsiktig).result.forstaUnderskottAr).toBe(2058);
    expect(mellan.tillAr).toBe(2079);
  });
  it("what-if: 1 000 kr more saved, 10 % lower spending, one point lower return", () => {
    const svar = Object.fromEntries(vadHanderOm(mellan).map((v) => [v.id, v.tidigasteAr]));
    expect(svar).toEqual({ sparar_mer: 2044, lagre_utgifter: 2042, lagre_avkastning: 2046 });
  });
  // From the review of 2026-12-21: the curve, the solver, the margin and the projection are
  // four views of one calculation and have to agree at the step between two years.
  it("the curve steps from 2045 to 2044 between 15 900 and 16 000 kr with the careful return", () => {
    expect(frihetskurva(forsiktig, [15_900, 16_000])).toEqual([2045, 2044]);
  });
  it("the solver asks for the saving where the curve steps", () => {
    expect(sparkravForAr(forsiktig, 2044)).toEqual({ utfall: "spara_mer", krPerManad: 7000 });
    expect(loneutrymme(forsiktig, 2044).sparande + 7000).toBe(16_000);
    expect(sparkravForAr(mellan, 2044)).toEqual({ utfall: "haller_redan" });
  });
  it("the projection holds at 60 with that saving and not with a hundred less", () => {
    const vid = (kr: number) =>
      projiceraHushall(medSparande(forsiktig, kr)).result.forstaUnderskottAr;
    expect(vid(16_000)).toBeNull();
    expect(vid(15_900)).not.toBeNull();
  });
  it("the margin is the saving below which the projection stops holding", () => {
    const m = sparutrymme(mellan);
    expect(m).toEqual({ nu: 9000, krav: 8800 });
    const vid = (kr: number) => projiceraHushall(medSparande(mellan, kr)).result.forstaUnderskottAr;
    expect(vid(8800)).toBeNull();
    expect(vid(8700)).not.toBeNull();
    expect(sparutrymme(forsiktig).krav).toBeNull();
  });
  it("what the solver says for a year is what the curve shows for that saving", () => {
    // 38 439 kr of the wage is left after tax, less the 9 000 kr already saved.
    expect(loneutrymme(forsiktig, 2044)).toEqual({
      lonEfterSkatt: 38_439,
      sparande: 9000,
      hogstaExtra: 29_400,
    });
    let provade = 0;
    for (let ar = 2028; ar <= 2048; ar += 1) {
      const krav = sparkravForAr(forsiktig, ar);
      if (krav.utfall !== "spara_mer") continue;
      provade += 1;
      expect(tidigasteAr(medSparande(forsiktig, 9000 + krav.krPerManad))).toBe(ar);
    }
    expect(provade).toBeGreaterThan(5);
    expect(sparkravForAr(forsiktig, 2030)).toEqual({ utfall: "gar_inte" });
  });
  it("saving more with the year unchanged still leaves more when the wage stops", () => {
    const mer = vadHanderOm(mellan).find((v) => v.id === "sparar_mer");
    expect(mer?.slutAr).toBe(2044);
    expect(mer?.merVidSlut).toBeGreaterThan(17 * 12_000 * 100);
  });
});

describe("the risk grid of the example, at the plan's own spending", () => {
  const data = exempelplan();
  const senaste = EXEMPEL_AVSTAMNINGAR.at(-1) ?? null;
  const t = tolka(data, AR);
  const bas = hushallMedAvstamning(data, AR, senaste);
  if (!t.ok || bas === null) throw new Error("example plan");
  const fodd = bas.personer[0]?.fodelsear ?? 0;
  const rad = (index: number) => {
    const karta = hallbarhetskarta({
      ...bas,
      realAvkastning: t.plan.avkastning[index] ?? bas.realAvkastning,
    });
    const r = karta.utgifter.indexOf(karta.planens.utgifter);
    return Object.fromEntries(
      karta.ar.map((ar, c) => [ar - fodd, karta.underskott[r]?.[c] ?? null] as const),
    );
  };
  it("middle: runs out when stopping at 55 to 57, holds from 58", () => {
    const m = rad(1);
    expect([m[55], m[56], m[57], m[58], m[62]]).toEqual([2058, 2064, 2071, null, null]);
  });
  it("careful: holds from 63, and the plan's own age of 62 runs out in 2076", () => {
    const f = rad(0);
    expect([f[55], f[56], f[57], f[58], f[62], f[63]]).toEqual([
      2046,
      2052,
      2057,
      2061,
      2076,
      null,
    ]);
  });
});

// Households where the room in the wage is not simply the first year's income, from the
// independent review of the wage cap on 2026-12-21. All invented.
describe("the room the wage leaves for saving, in households that are not one earner at work", () => {
  const malmo = kommuner(AR).find((k) => k.namn === "MALMÖ")?.kod ?? "";
  const allman = (fran: string, perManad: string, till = ""): PensionData => ({
    id: `p${fran}`,
    typ: "allman",
    franAlder: fran,
    tillAlder: till,
    perManad,
    avtal: "",
  });
  const hushall = (plan: PlanData) => {
    const t = tolka(plan, AR);
    if (!t.ok) throw new Error(t.saknas.join(", "));
    const mellan = t.plan.avkastning[1];
    return { ...t.plan.hushall, realAvkastning: mellan };
  };
  const en = (over: Partial<PersonData>): PersonData => ({
    ...tomPerson(),
    fodelsear: "1984",
    lon: "50000",
    sparande: "9000",
    slutaVid: "60",
    isk: "850000",
    pensioner: [allman("69", "20000")],
    ...over,
  });

  it("a plan whose stop age is already reached still has the wage when a later year is asked for", () => {
    const h = hushall({
      ...tomPlan(),
      kommun: malmo,
      utgifter: "23000",
      horisont: "95",
      personer: [en({ slutaVid: "43" })],
    });
    expect(loneutrymme(h).lonEfterSkatt).toBe(0);
    expect(loneutrymme(h, 2043).lonEfterSkatt).toBe(38_439);
    expect(sparkravForAr(h, 2043)).toEqual({ utfall: "spara_mer", krPerManad: 1500 });
  });

  it("a pension paid in the same years is not counted as wage", () => {
    const h = hushall({
      ...tomPlan(),
      kommun: malmo,
      utgifter: "30000",
      horisont: "95",
      personer: [
        en({
          fodelsear: "1964",
          lon: "40000",
          sparande: "5000",
          slutaVid: "67",
          isk: "300000",
          pensioner: [allman("63", "15000", "65"), allman("67", "20000")],
        }),
      ],
    });
    const utrymme = loneutrymme(h, 2033);
    // The year's income with the pension is 41 779 kr a month; the wage alone leaves less.
    expect(utrymme.lonEfterSkatt).toBeLessThan(32_000);
    expect(utrymme.sparande + utrymme.hogstaExtra).toBeLessThanOrEqual(utrymme.lonEfterSkatt);
    const krav = sparkravForAr(h, 2033);
    if (krav.utfall === "spara_mer") {
      expect(5000 + krav.krPerManad).toBeLessThanOrEqual(utrymme.lonEfterSkatt);
    }
  });

  it("with two savers nobody is asked to save more than their own wage, and the curve agrees", () => {
    const h = hushall({
      ...tomPlan(),
      kommun: malmo,
      utgifter: "40000",
      horisont: "95",
      personer: [
        en({ lon: "15000", sparande: "2000", isk: "100000" }),
        en({ lon: "70000", sparande: "10000", isk: "500000" }),
      ],
    });
    const fran = tidigasteAr(h);
    if (fran === null) throw new Error("the plan holds some year");
    const utrymme = loneutrymme(h, fran - 1);
    // The first person's 2 000 kr is a sixth of the saving and their wage after tax the limit.
    const forsta = projiceraHushall(h).result.ar[0]?.personer[0]?.inkomstEfterSkatt ?? 0;
    expect((utrymme.sparande + utrymme.hogstaExtra) / 6).toBeLessThanOrEqual(forsta / 1200);
    const krav = sparkravForAr(h, fran - 1);
    expect(krav.utfall).toBe("spara_mer");
    if (krav.utfall === "spara_mer") {
      expect(tidigasteAr(medSparande(h, 12_000 + krav.krPerManad))).toBe(fran - 1);
      expect(tidigasteAr(medSparande(h, 12_000 + krav.krPerManad - 100))).toBe(fran);
    }
  });

  it("the year the plan starts leaves nothing to save from", () => {
    const h = hushall({
      ...tomPlan(),
      kommun: malmo,
      utgifter: "23000",
      horisont: "95",
      personer: [en({})],
    });
    expect(loneutrymme(h, AR)).toEqual({ lonEfterSkatt: 0, sparande: 9000, hogstaExtra: 0 });
    expect(sparkravForAr(h, AR)).toEqual({ utfall: "gar_inte" });
  });

  it("with an uneven split the limit is the person who reaches their own wage first", () => {
    const h = hushall({
      ...tomPlan(),
      kommun: malmo,
      utgifter: "38000",
      horisont: "95",
      personer: [
        en({ lon: "15000", sparande: "3000", slutaVid: "65", isk: "100000" }),
        en({ lon: "70000", sparande: "1000", slutaVid: "65", isk: "400000" }),
      ],
    });
    const utrymme = loneutrymme(h, 2044);
    // Three quarters of the saving is the first person's, whose wage after tax is 12 823 kr.
    expect(utrymme.sparande + utrymme.hogstaExtra).toBe(17_000);
    expect(utrymme.lonEfterSkatt).toBeGreaterThan(60_000);
    expect(hogstaSparande(h)).toBeLessThanOrEqual(17_000);
  });

  it("the curve ends where the saving would pass the wage", () => {
    const h = hushall({
      ...tomPlan(),
      kommun: malmo,
      utgifter: "23000",
      horisont: "95",
      personer: [
        en({
          lon: "15000",
          sparande: "12000",
          slutaVid: "65",
          isk: "100000",
          pensioner: [allman("67", "12000")],
        }),
      ],
    });
    expect(hogstaSparande(h)).toBe(12_800);
    expect(sparkravForAr(h, 2047)).toEqual({ utfall: "spara_mer", krPerManad: 500 });
    expect(sparkravForAr(h, 2046)).toEqual({ utfall: "gar_inte" });
  });

  it("with saving that stops at an age the solver, the curve and the margin still agree", () => {
    const h = hushall({
      ...tomPlan(),
      kommun: malmo,
      utgifter: "23000",
      horisont: "95",
      personer: [en({ sparaTill: "50" })],
    });
    expect(h.personer[0]?.sparaTillAlder).toBe(50);
    const fran = tidigasteAr(h);
    if (fran === null) throw new Error("the plan holds some year");
    // Stopping the saving at 50 cannot give an earlier year than saving all the way.
    const utan = hushall({
      ...tomPlan(),
      kommun: malmo,
      utgifter: "23000",
      horisont: "95",
      personer: [en({})],
    });
    expect(fran).toBeGreaterThanOrEqual(tidigasteAr(utan) ?? 0);
    const krav = sparkravForAr(h, fran - 1);
    if (krav.utfall === "spara_mer") {
      expect(tidigasteAr(medSparande(h, 9000 + krav.krPerManad))).toBe(fran - 1);
      expect(tidigasteAr(medSparande(h, 9000 + krav.krPerManad - 100))).toBe(fran);
    }
    // The saving is still the plan's, and the age follows every variant of the household.
    expect(loneutrymme(h, fran).sparande).toBe(9000);
    expect(medSparande(h, 12_000).personer[0]?.sparaTillAlder).toBe(50);
    const m = sparutrymme({
      ...h,
      personer: h.personer.map((p) => ({ ...p, slutaJobbaAlder: fran - p.fodelsear })),
    });
    expect(m.krav).not.toBeNull();
    expect(m.krav).toBeLessThanOrEqual(9000);
  });

  it("the what-if rows share extra saving as the curve does", () => {
    const h = hushall({
      ...tomPlan(),
      kommun: malmo,
      utgifter: "40000",
      horisont: "95",
      personer: [
        en({ lon: "45000", sparande: "0", slutaVid: "65", isk: "100000" }),
        en({ lon: "60000", sparande: "7000", slutaVid: "65", isk: "400000", sparaTill: "50" }),
      ],
    });
    const mer = vadHanderOm(h).find((v) => v.id === "sparar_mer");
    expect(mer?.tidigasteAr).toBe(tidigasteAr(medSparande(h, 8000)));
    const rad = varianter(h).find((v) => v.id === "sparande+3000");
    expect(rad?.hushall.personer.map((p) => p.sparandePerAr)).toEqual(
      medSparande(h, 10_000).personer.map((p) => p.sparandePerAr),
    );
    expect(rad?.hushall.personer[1]?.sparaTillAlder).toBe(50);
  });
});
