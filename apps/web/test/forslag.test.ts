import { inkomstskatt, kommuner, oreFromSek, skattesatserForKommun } from "@frihetsplan/rules";
import { describe, expect, it } from "vitest";
import { riktalderFor, utgifterIdag } from "../lib/forslag";
import { tomPerson, tomPlan, type PlanData } from "../lib/plan";

const AR = 2027;
const kommun = kommuner(AR).find((k) => k.namn === "MALMÖ")?.kod ?? "";
const plan: PlanData = {
  ...tomPlan(),
  kommun,
  personer: [{ ...tomPerson(), fodelsear: "1984", lon: "50 000", sparande: "9 000" }],
};

describe("utgifterIdag", () => {
  it("is the wage after tax less the saving, per month, rounded down to a hundred", () => {
    const satser = skattesatserForKommun(AR, kommun);
    const efterSkatt = inkomstskatt(AR, {
      fodelsear: 1984,
      arbetsinkomst: oreFromSek("600000"),
      pensionsinkomst: oreFromSek("0"),
      kommunalSkattesats: satser.kommunalSkattesats,
      begravningsavgiftssats: satser.begravningsavgiftssats,
    }).result.efterSkatt;
    const exakt = efterSkatt / 100 / 12 - 9000;
    const forslag = utgifterIdag(plan, AR);
    expect(forslag).toBe(Math.floor(exakt / 100) * 100);
    expect(forslag).toBeGreaterThan(20_000);
    expect(forslag).toBeLessThan(35_000);
  });
  it("adds up a household and leaves out someone without a wage", () => {
    const tva = { ...plan, personer: [...plan.personer, { ...tomPerson(), fodelsear: "1986" }] };
    expect(utgifterIdag(tva, AR)).toBe(utgifterIdag(plan, AR));
  });
  it("says nothing until there is a wage, a birth year and a kommun", () => {
    expect(utgifterIdag({ ...plan, kommun: "" }, AR)).toBeNull();
    expect(
      utgifterIdag({ ...plan, personer: [{ ...tomPerson(), fodelsear: "1984" }] }, AR),
    ).toBeNull();
    expect(utgifterIdag({ ...plan, personer: [{ ...tomPerson(), lon: "50000" }] }, AR)).toBeNull();
  });
});

describe("riktalderFor", () => {
  it("reads the age from the table for the birth year", () => {
    expect(riktalderFor("1958")).toBe(66);
    expect(riktalderFor("")).toBeNull();
  });
});
