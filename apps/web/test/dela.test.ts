import { describe, expect, it } from "vitest";
import { planFranHash, planTillHash } from "../lib/dela";
import { exempelplan } from "../lib/exempel";
import { utgifterIdag } from "../lib/forslag";
import { tolka, tomPlan } from "../lib/plan";
import { DEFAULT_YEAR } from "../lib/years";

describe("a plan in a link", () => {
  it("comes back as it was, with å, ä and ö", () => {
    const plan = exempelplan();
    const hash = planTillHash(plan);
    expect(hash).toMatch(/^#delad=[A-Za-z0-9_-]+$/);
    expect(planFranHash(hash)).toEqual(plan);
  });
  it("an empty plan comes back too", () => {
    expect(planFranHash(planTillHash(tomPlan()))).toEqual(tomPlan());
  });
  it("gives nothing for a hash that is not a plan", () => {
    expect(planFranHash("")).toBeNull();
    expect(planFranHash("#mal")).toBeNull();
    expect(planFranHash("#delad=")).toBeNull();
    expect(planFranHash("#delad=%%%")).toBeNull();
    expect(planFranHash(`#delad=${btoa(JSON.stringify({ version: 2 }))}`)).toBeNull();
    expect(planFranHash(`#delad=${btoa('{"__proto__":{"x":1},"version":1}')}`)).toBeNull();
    expect(planFranHash(`#delad=${"A".repeat(30_000)}`)).toBeNull();
  });
});

describe("a link someone else made", () => {
  const hash = (over: Record<string, unknown>) =>
    `#delad=${btoa(JSON.stringify({ ...exempelplan(), ...over }))}`;
  it("with a kommun the rules do not know opens as a plan without a kommun", () => {
    for (const kommun of ["9999", "__proto__", "constructor", "toString"]) {
      const plan = planFranHash(hash({ kommun }));
      expect(plan?.kommun).toBe("");
      if (plan === null) throw new Error("the plan reads");
      const t = tolka(plan, DEFAULT_YEAR);
      expect(t.ok).toBe(false);
      if (!t.ok) expect(t.saknas).toContain("kommun");
      expect(utgifterIdag(plan, DEFAULT_YEAR)).toBeNull();
    }
  });
  it("with a kommun typed straight into a plan is asked for again, not a crash", () => {
    const t = tolka({ ...exempelplan(), kommun: "toString" }, DEFAULT_YEAR);
    expect(t.ok).toBe(false);
    expect(utgifterIdag({ ...exempelplan(), kommun: "9999" }, DEFAULT_YEAR)).toBeNull();
  });
  it("with a length of plan the form cannot give is not read", () => {
    expect(planFranHash(hash({ horisont: "999" }))).toBeNull();
    const t = tolka({ ...exempelplan(), horisont: "999" }, DEFAULT_YEAR);
    expect(t.ok).toBe(false);
  });
});
