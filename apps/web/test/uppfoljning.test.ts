import { kommuner } from "@frihetsplan/rules";
import { describe, expect, it } from "vitest";
import { tomPerson, tomPlan, type PlanData } from "../lib/plan";
import {
  arMellan,
  lage,
  planbana,
  tidigastMedAvstamning,
  vardeVid,
  type Avstamning,
} from "../lib/uppfoljning";

const AR = 2027;
const plan: PlanData = {
  ...tomPlan(),
  kommun: kommuner(AR)[0]?.kod ?? "",
  utgifter: "27000",
  personer: [
    {
      ...tomPerson(),
      fodelsear: "1982",
      lon: "48000",
      sparande: "7000",
      slutaVid: "62",
      isk: "1400000",
      pensioner: [
        { id: "p1", typ: "allman", franAlder: "66", tillAlder: "", perManad: "19500", avtal: "" },
      ],
    },
  ],
};
const a = (datum: string, isk: number, insatt: number | null = null): Avstamning => ({
  id: datum,
  datum,
  isk,
  kf: 0,
  af: 0,
  ovrigt: 0,
  insatt,
  anteckning: null,
  prognos_ar: null,
  prognos_regelar: null,
});

describe("vardeVid", () => {
  it("is the start at time zero and follows a straight line between year ends", () => {
    expect(vardeVid(100, [200, 400], 0)).toBe(100);
    expect(vardeVid(100, [200, 400], 0.5)).toBe(150);
    expect(vardeVid(100, [200, 400], 1)).toBe(200);
    expect(vardeVid(100, [200, 400], 1.25)).toBe(250);
    expect(vardeVid(100, [200, 400], 9)).toBe(400);
    expect(vardeVid(100, [200, 400], -1)).toBe(100);
  });
});

describe("arMellan", () => {
  it("counts a year as a year", () => {
    expect(arMellan("2027-01-01", "2028-01-01")).toBeCloseTo(1, 2);
    expect(arMellan("2027-01-01", "2027-07-02")).toBeCloseTo(0.5, 2);
  });
});

describe("planbana and lage", () => {
  const bana = planbana(plan, AR);
  it("starts at the plan's own sum and grows while the person works and saves", () => {
    expect(bana?.start).toBe(1_400_000);
    expect(bana?.mellan[0]).toBeGreaterThan(1_400_000);
    expect(bana?.gynnsam[5]).toBeGreaterThan(bana?.forsiktig[5] ?? 0);
    expect(bana?.tidigasteAr).not.toBeNull();
  });

  it("is null for a plan that is not filled in", () => {
    expect(planbana(tomPlan(), AR)).toBeNull();
  });

  it("compares the latest check-in with what the plan expected that day", () => {
    if (!bana) throw new Error("no course");
    const efterEttAr = bana.mellan[0] ?? 0;
    const l = lage(bana, "2027-01-01", [
      a("2027-07-01", 1_450_000),
      a("2028-01-01", efterEttAr + 50_000, 84_000),
    ]);
    expect(l?.nu).toBe(efterEttAr + 50_000);
    expect(Math.abs((l?.forvantat ?? 0) - efterEttAr)).toBeLessThan(2_000);
    expect(l?.skillnad).toBeGreaterThan(45_000);
    expect(l?.sedanSist).toEqual({ forandring: efterEttAr + 50_000 - 1_450_000, insatt: 84_000 });
  });

  it("has nothing to say without a check-in", () => {
    if (!bana) throw new Error("no course");
    expect(lage(bana, "2027-01-01", [])).toBeNull();
  });
});

describe("tidigastMedAvstamning", () => {
  it("more money than the plan had never gives a later year, and less never an earlier one", () => {
    const bas = planbana(plan, AR)?.tidigasteAr ?? 0;
    const mer = tidigastMedAvstamning(plan, AR, a("2027-06-01", 2_400_000));
    const mindre = tidigastMedAvstamning(plan, AR, a("2027-06-01", 600_000));
    expect(mer).not.toBeNull();
    expect(mer ?? 0).toBeLessThanOrEqual(bas);
    expect(mindre === null || mindre >= bas).toBe(true);
    expect(tidigastMedAvstamning(plan, AR, a("2027-06-01", 1_400_000))).toBe(bas);
  });
});

describe("the expected course of a plan saved in an earlier year", () => {
  // Saving that stops at 46: the person is 44 the year the plan is saved.
  const medStopp: PlanData = {
    ...plan,
    personer: plan.personer.map((p) => ({ ...p, sparaTill: "46" })),
  };
  it("keeps the ages where they were when the rules have moved on a year", () => {
    const da = planbana(medStopp, 2026);
    const nu = planbana(medStopp, 2027, 2026);
    const utanPlanAr = planbana(medStopp, 2027);
    if (!da || !nu || !utanPlanAr) throw new Error("the plan is complete");
    // Two years of saving in both, so the sums after two years are close: only the rules differ.
    const skillnad = Math.abs((nu.mellan[1] ?? 0) - (da.mellan[1] ?? 0));
    expect(skillnad).toBeLessThan(10_000);
    // Read from the rules year the saving would stop a year early: a year of saving is lost.
    expect((da.mellan[1] ?? 0) - (utanPlanAr.mellan[1] ?? 0)).toBeGreaterThan(60_000);
    expect(nu.startAr).toBe(2026);
  });
  it("still gives the earliest year from today", () => {
    expect(planbana(medStopp, 2027, 2026)?.tidigasteAr).toBe(planbana(medStopp, 2027)?.tidigasteAr);
  });
});
