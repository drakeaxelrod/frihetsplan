import { kommuner } from "@frihetsplan/rules";
import { projiceraHushall } from "@frihetsplan/sim";
import { describe, expect, it } from "vitest";
import { tolka, tomPerson, tomPlan, type PlanData } from "../lib/plan";
import { kontoslag, ordningsjamforelse, uttagsplan } from "../lib/uttag";

const AR = 2027;
const kommun = kommuner(AR).find((k) => k.namn === "LUND")?.kod ?? "";
const person = {
  ...tomPerson(),
  fodelsear: "1970",
  lon: "50000",
  sparande: "8000",
  slutaVid: "62",
  isk: "1500000",
  pensioner: [
    {
      id: "p1",
      typ: "allman" as const,
      franAlder: "67",
      tillAlder: "",
      perManad: "19000",
      avtal: "" as const,
    },
  ],
};
const bygg = (p: typeof person) => {
  const data: PlanData = { ...tomPlan(), personer: [p], kommun, utgifter: "27000" };
  const t = tolka(data, AR);
  if (!t.ok) throw new Error(t.saknas.join(", "));
  return { ...t.plan.hushall, realAvkastning: t.plan.avkastning[1] };
};
const bara = bygg(person);
const tre = bygg({
  ...person,
  isk: "600000",
  kf: "500000",
  afVarde: "400000",
  afKostnad: "150000",
});

describe("uttagsplan", () => {
  const rader = uttagsplan(tre);
  it("starts the year the wage stops and runs to the plan's last year", () => {
    expect(rader[0]?.ar).toBe(1970 + 62);
    expect(rader.at(-1)?.ar).toBe(tre.tillAr);
    expect(rader[0]?.alder).toBe(62);
  });
  it("carries the projection's own figures", () => {
    const y = projiceraHushall(tre).result.ar.find((r) => r.ar === 1970 + 62);
    expect(rader[0]?.uttag).toBe(y?.personer[0]?.uttag);
    expect((rader[0]?.isk ?? 0) + (rader[0]?.kf ?? 0) + (rader[0]?.af ?? 0)).toBe(
      y?.tillgangarVidAretsSlut,
    );
  });
});

describe("ordningsjamforelse", () => {
  it("has nothing to compare with one kind of account", () => {
    expect(kontoslag(bara)).toEqual(["isk"]);
    expect(ordningsjamforelse(bara)).toEqual([]);
  });
  it("tries every order once and marks the plan's own, whose figures are the plan's", () => {
    const alla = ordningsjamforelse(tre);
    expect(alla).toHaveLength(6);
    expect(new Set(alla.map((o) => o.ordning.join(","))).size).toBe(6);
    const egen = alla.filter((o) => o.planens);
    expect(egen).toHaveLength(1);
    expect(egen[0]?.summaSkatt).toBe(projiceraHushall(tre).result.summaSkatt);
  });
  it("leaves out the account the household does not have", () => {
    const tva = bygg({ ...person, kf: "500000" });
    const alla = ordningsjamforelse(tva);
    expect(alla.map((o) => o.ordning.join(","))).toEqual(["isk,kf", "kf,isk"]);
  });
});
