import { describe, expect, it } from "vitest";
import { EXEMPEL_AVSTAMNINGAR, EXEMPEL_PLANDATUM, exempelplan } from "../lib/exempel";
import { frihetsrapport } from "../lib/rapport";

const AR = 2027;
const plan = exempelplan();

describe("frihetsrapport, for the example", () => {
  const r = frihetsrapport(plan, AR, EXEMPEL_PLANDATUM, EXEMPEL_AVSTAMNINGAR);
  if (r === null) throw new Error("no report");

  it("is about the latest check-in and the one before it", () => {
    expect(r.datum).toBe("2026-12-15");
    expect(r.forraDatum).toBe("2026-09-30");
    expect(r.nu).toBe(1_779_000);
  });
  it("splits the change into what was paid in and what the value did", () => {
    expect(r.forandring).toBe(77_000);
    expect(r.insatt).toBe(24_000);
    expect(r.varde).toBe(53_000);
  });
  it("gives the earliest year now and then, and the year in the plan", () => {
    expect(r.tidigastNu).toBe(2040);
    expect(r.tidigastForra).toBe(2041);
    expect(r.malAr).toBe(2044);
  });
  it("names a next milestone that is not reached, and the weakest stress test", () => {
    // In kronor, as on the Mål page: 120 634 kr short of the careful target.
    expect(r.nastaMilstolpe).toEqual({ id: "forsiktigt", saknas: 120_634 });
    expect(r.svagast).not.toBeNull();
    expect(r.svagast?.id).not.toBe("plan");
  });
});

describe("frihetsrapport, edge cases", () => {
  it("has no report without a check-in", () => {
    expect(frihetsrapport(plan, AR, EXEMPEL_PLANDATUM, [])).toBeNull();
  });
  it("with one check-in there is nothing to compare with", () => {
    const r = frihetsrapport(plan, AR, EXEMPEL_PLANDATUM, EXEMPEL_AVSTAMNINGAR.slice(0, 1));
    expect(r?.forraDatum).toBeNull();
    expect(r?.forandring).toBeNull();
    expect(r?.tidigastForra).toBeNull();
    expect(r?.nyaMilstolpar).toEqual([]);
  });
  it("a milestone passed between two check-ins is reported as new", () => {
    const mall = EXEMPEL_AVSTAMNINGAR[0];
    if (!mall) throw new Error("no example check-in");
    const lag = { ...mall, id: "a", datum: "2026-01-31", isk: 50_000, af: 0 };
    const hog = { ...mall, id: "b", datum: "2026-06-30", isk: 400_000, af: 0 };
    const r = frihetsrapport(plan, AR, EXEMPEL_PLANDATUM, [lag, hog]);
    expect(r?.nyaMilstolpar).toContain("buffert");
    expect(r?.nyaMilstolpar).toContain("ett_ar");
  });
});
