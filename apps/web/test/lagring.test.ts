import { describe, expect, it } from "vitest";
import { exempelplan } from "../lib/exempel";
import {
  avstamningarI,
  lasSparat,
  MAX_PLANER,
  medAvstamning,
  medPlan,
  planerI,
  TOMT,
  utanPlan,
} from "../lib/lagring";

const plan = exempelplan();
const NU = "2027-03-01T10:00:00.000Z";
const avst = (datum: string) => ({
  datum,
  isk: 1_000_000,
  kf: 0,
  af: 0,
  ovrigt: 0,
  insatt: null,
  anteckning: null,
  prognos_ar: 2044,
  prognos_regelar: 2027,
});

describe("what is saved in the browser", () => {
  it("a plan is added, changed in place, and comes back through a file", () => {
    const a = medPlan(TOMT, plan, "  Min plan  ", 2027, null, NU, "p1");
    expect(a.svar).toEqual({ ok: true, id: "p1" });
    const b = medPlan(a.sparat, plan, "Nytt namn", 2027, "p1", "2027-04-01T10:00:00.000Z", "x");
    expect(planerI(b.sparat)).toHaveLength(1);
    expect(planerI(b.sparat)[0]).toMatchObject({ namn: "Nytt namn", skapad: NU });
    expect(lasSparat(JSON.stringify(b.sparat))).toEqual(b.sparat);
  });
  it("refuses the twenty-first plan and a change to a plan that is not there", () => {
    let s = TOMT;
    for (let i = 0; i < MAX_PLANER; i += 1)
      s = medPlan(s, plan, "P", 2027, null, NU, `p${String(i)}`).sparat;
    expect(medPlan(s, plan, "En till", 2027, null, NU, "ny").svar).toEqual({
      ok: false,
      fel: "for_manga",
    });
    expect(medPlan(TOMT, plan, "X", 2027, "saknas", NU, "ny").svar).toEqual({
      ok: false,
      fel: "fel",
    });
  });
  it("one check-in per plan and day, sorted by date, gone with its plan", () => {
    const s0 = medPlan(TOMT, plan, "P", 2027, null, NU, "p1").sparat;
    const s1 = medAvstamning(s0, "p1", avst("2027-06-30"), "a1");
    const s2 = medAvstamning(s1.sparat, "p1", avst("2027-03-31"), "a2");
    expect(s2.svar).toBe("ok");
    expect(medAvstamning(s2.sparat, "p1", avst("2027-06-30"), "a3").svar).toBe("finns");
    expect(medAvstamning(s2.sparat, "annan", avst("2027-09-30"), "a4").svar).toBe("fel");
    expect(avstamningarI(s2.sparat, "p1").map((a) => a.datum)).toEqual([
      "2027-03-31",
      "2027-06-30",
    ]);
    expect(utanPlan(s2.sparat, "p1")).toEqual(TOMT);
  });
});

describe("a file someone chose", () => {
  it("that is not ours gives nothing", () => {
    for (const raw of [
      "",
      "inte json",
      "[]",
      '{"version":2,"planer":[],"avstamningar":[]}',
      '{"version":1}',
    ]) {
      expect(lasSparat(raw)).toBeNull();
    }
    expect(lasSparat(null)).toBeNull();
    expect(
      lasSparat(`{"version":1,"planer":[],"avstamningar":[],"x":"${"a".repeat(2_100_000)}"}`),
    ).toBeNull();
  });
  it("keeps what can be read and drops the rest", () => {
    const bra = medPlan(TOMT, plan, "Bra", 2027, null, NU, "p1").sparat.planer[0];
    const raw = JSON.stringify({
      version: 1,
      __proto__: { x: 1 },
      planer: [
        bra,
        { id: "p2", namn: 5 },
        { ...bra },
        null,
        { ...bra, id: "p3", data: { version: 9 } },
      ],
      avstamningar: [
        { id: "a1", planId: "p1", ...avst("2027-03-31") },
        { id: "a2", planId: "finns-inte", ...avst("2027-03-31") },
        { id: "a3", planId: "p1", ...avst("2027-03-31") },
        { id: "a4", planId: "p1", ...avst("2027-04-30"), isk: -5 },
        { id: "a5", planId: "p1", ...avst("inte ett datum") },
      ],
    });
    const s = lasSparat(raw);
    expect(s?.planer.map((p) => p.id)).toEqual(["p1", "p3"]);
    // A plan this version cannot read is kept, so that it can still be deleted or exported.
    expect(s?.planer[1]?.data).toBeNull();
    expect(s?.avstamningar.map((a) => a.id)).toEqual(["a1"]);
  });
});
