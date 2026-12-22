import { kommuner, oreFromSek, rateFromDecimal } from "@frihetsplan/rules";
import { projiceraHushall, type Hushall } from "@frihetsplan/sim";
import { describe, expect, it } from "vitest";
import {
  frihetskurva,
  hallbarhetskarta,
  kopetsKostnad,
  vadHanderOm,
  behovIdag,
  hogstaUtgifter,
  kapital,
  malbild,
  medUtgiftsfaktor,
  milstolpar,
  spak,
  sparkravForAr,
  sparutrymme,
  stresstester,
  tidigasteAr,
  utanSparande,
  varianter,
} from "../lib/malbild";
import { tolka, tomPerson, tomPlan, type PlanData } from "../lib/plan";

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
const t = tolka(plan, AR);
if (!t.ok) throw new Error("plan");
const hushall = { ...t.plan.hushall, realAvkastning: t.plan.avkastning[1] };
const medKapital = (ore: number) => ({
  ...hushall,
  personer: hushall.personer.map((p) => ({ ...p, isk: ore as typeof p.isk })),
});

describe("behovIdag", () => {
  const behov = behovIdag(hushall);
  it("is a sum with which the plan holds, and a little less does not", () => {
    expect(behov).not.toBeNull();
    if (behov === null) return;
    expect(projiceraHushall(medKapital(behov)).result.haller).toBe(true);
    expect(projiceraHushall(medKapital(Math.floor(behov * 0.99))).result.haller).toBe(false);
  });
  it("is higher when nothing more is saved", () => {
    const utan = behovIdag(utanSparande(hushall));
    expect(utan).toBeGreaterThan(behov ?? 0);
  });
  it("is zero when the pensions alone cover the spending", () => {
    const rik = { ...hushall, utgifterPerAr: 0 as typeof hushall.utgifterPerAr };
    expect(behovIdag(rik)).toBe(0);
  });
});

describe("malbild", () => {
  it("reports today's sum and what the plan has when the wage stops", () => {
    const m = malbild(hushall);
    expect(m.nu).toBe(kapital(hushall));
    expect(m.slutAr).toBe(1982 + 62);
    expect(m.vidSlut).toBeGreaterThan(m.nu);
  });
});

describe("spakar", () => {
  const alla = varianter(hushall).map(spak);
  const ar = (id: string) => alla.find((s) => s.id === id)?.tidigasteAr ?? Infinity;
  it("saving more or spending less never gives a later year", () => {
    expect(ar("sparande+1000")).toBeLessThanOrEqual(ar("plan"));
    expect(ar("sparande+3000")).toBeLessThanOrEqual(ar("sparande+1000"));
    expect(ar("utgifter-1000")).toBeLessThanOrEqual(ar("plan"));
    expect(ar("utgifter-3000")).toBeLessThanOrEqual(ar("utgifter-1000"));
  });
  it("spending more never gives an earlier year", () => {
    expect(ar("utgifter+1000")).toBeGreaterThanOrEqual(ar("plan"));
    expect(ar("utgifter+3000")).toBeGreaterThanOrEqual(ar("utgifter+1000"));
  });
});

describe("sparkravForAr", () => {
  const plan = tidigasteAr(hushall) ?? 0;
  it("needs nothing more for the year the plan already reaches", () => {
    expect(sparkravForAr(hushall, plan)).toEqual({ utfall: "haller_redan" });
  });
  it("gives an amount for an earlier year that makes the plan hold, and a hundred less does not", () => {
    const krav = sparkravForAr(hushall, plan - 2);
    expect(krav.utfall).toBe("spara_mer");
    if (krav.utfall !== "spara_mer") return;
    const med = (kr: number) => ({
      ...hushall,
      personer: hushall.personer.map((p) => ({
        ...p,
        slutaJobbaAlder: plan - 2 - p.fodelsear,
        sparandePerAr: (p.sparandePerAr + kr * 1200) as typeof p.sparandePerAr,
      })),
    });
    expect(projiceraHushall(med(krav.krPerManad)).result.haller).toBe(true);
    expect(projiceraHushall(med(krav.krPerManad - 100)).result.haller).toBe(false);
  });
  it("says so when no saving that the wage leaves room for is enough", () => {
    expect(sparkravForAr(hushall, 2028)).toEqual({ utfall: "gar_inte" });
  });
});

describe("milstolpar", () => {
  const t2 = tolka(plan, AR);
  if (!t2.ok) throw new Error("plan");
  const forsiktig = { ...t2.plan.hushall, realAvkastning: t2.plan.avkastning[0] };
  const lista = milstolpar(hushall, forsiktig);
  const av = (id: string) => lista.find((m) => m.id === id);
  it("counts half a year and a whole year of spending", () => {
    expect(av("buffert")?.mal).toBe(27000 * 6 * 100);
    expect(av("ett_ar")?.mal).toBe(27000 * 12 * 100);
    expect(av("ett_ar")?.nadd).toBe(true);
    expect(av("ett_ar")?.saknas).toBe(0);
  });
  it("needs more to stop today than to stop paying in, and more with the careful assumption than the middle one", () => {
    const stop = av("sluta_i_dag")?.mal ?? 0;
    const coast = av("utan_insattningar")?.mal ?? 0;
    expect(stop).toBeGreaterThan(coast);
    expect(av("forsiktigt")?.mal ?? 0).toBeGreaterThan(behovIdag(hushall) ?? 0);
    expect(av("sluta_i_dag")?.saknas).toBe(stop - kapital(hushall));
  });
});

describe("hogstaUtgifter", () => {
  it("is a spending with which the plan holds, and a hundred more does not", () => {
    const max = hogstaUtgifter(hushall);
    expect(max).not.toBeNull();
    if (max === null) return;
    const med = (kr: number) => ({
      ...hushall,
      utgifterPerAr: (kr * 1200) as typeof hushall.utgifterPerAr,
    });
    expect(projiceraHushall(med(max)).result.haller).toBe(true);
    expect(projiceraHushall(med(max + 100)).result.haller).toBe(false);
    expect(max).toBeGreaterThanOrEqual(27000);
  });
});

describe("stresstester", () => {
  const tester = stresstester(hushall);
  const av = (id: string) => tester.find((s) => s.id === id);
  it("starts from the plan as it is", () => {
    expect(av("plan")?.haller).toBe(projiceraHushall(hushall).result.haller);
  });
  it("no test makes the money last longer than the plan does", () => {
    const plan0 = av("plan")?.sistaAr ?? 0;
    for (const id of ["borsfall", "lagre_pension", "hogre_utgifter"]) {
      expect(av(id)?.sistaAr ?? Infinity).toBeLessThanOrEqual(plan0);
    }
  });
  it("a longer life runs to the year the youngest reaches the higher age", () => {
    expect(av("langre_liv")?.tillAr).toBe(1982 + 105);
  });
  it("says what is left, or what is missing today, and never an earlier year than the plan's", () => {
    const plan0 = av("plan");
    for (const s of tester) {
      if (s.haller) {
        expect(s.saknasIdag).toBe(0);
        expect(s.kvarVidSlut).toBeGreaterThanOrEqual(0);
      } else {
        expect(s.kvarVidSlut).toBe(0);
        expect(s.saknasIdag ?? 1).toBeGreaterThan(0);
      }
      expect(s.lagstaSaldo).toBeGreaterThanOrEqual(0);
      if (s.id !== "plan" && plan0?.tidigasteAr != null) {
        expect(s.tidigasteAr ?? Infinity).toBeGreaterThanOrEqual(plan0.tidigasteAr);
      }
    }
  });
});

describe("milstolpar, progress", () => {
  it("is never shown as reached before it is", () => {
    const [mellan, forsiktig] = [
      hushall,
      { ...t.plan.hushall, realAvkastning: t.plan.avkastning[0] },
    ];
    for (const m of milstolpar(mellan, forsiktig)) {
      if (m.promille === null) continue;
      expect(m.promille === 1000).toBe(m.nadd);
      expect(m.promille).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("kopetsKostnad", () => {
  it("a cost never gives an earlier year, and a large one gives a later year", () => {
    const litet = kopetsKostnad(hushall, 1000, AR + 1);
    const stort = kopetsKostnad(hushall, 1_500_000, AR + 1);
    expect(litet.utan).toBe(tidigasteAr(hushall));
    expect(litet.med ?? Infinity).toBeGreaterThanOrEqual(litet.utan ?? Infinity);
    expect(stort.med ?? Infinity).toBeGreaterThan(stort.utan ?? Infinity);
  });
});

describe("vadHanderOm", () => {
  const svar = vadHanderOm(hushall);
  const nu = tidigasteAr(hushall) ?? Infinity;
  const av = (id: string) => svar.find((s) => s.id === id)?.tidigasteAr ?? Infinity;
  it("saving more or spending less is never later, a lower return never earlier", () => {
    expect(av("sparar_mer")).toBeLessThanOrEqual(nu);
    expect(av("lagre_utgifter")).toBeLessThanOrEqual(nu);
    expect(av("lagre_avkastning")).toBeGreaterThanOrEqual(nu);
  });
});

describe("the sum for stopping the deposits, around the line", () => {
  // The sum is found by trying, to within about a hundredth of a percent, so the line is
  // tested by what it means: reached exactly when the plan holds with no more saving.
  it("is reached exactly when the plan holds without more saving, and then nothing is missing", () => {
    const forsiktig = { ...t.plan.hushall, realAvkastning: t.plan.avkastning[0] };
    const mal = milstolpar(hushall, forsiktig).find((m) => m.id === "utan_insattningar")?.mal;
    if (mal == null) throw new Error("no sum");
    for (const ore of [Math.round(mal * 0.98), mal - 100, mal, mal + 100, Math.round(mal * 1.02)]) {
      const h = medKapital(ore);
      const m = milstolpar(h, forsiktig).find((x) => x.id === "utan_insattningar");
      const haller = projiceraHushall(utanSparande(h)).result.haller;
      expect(m?.nadd).toBe(haller);
      expect((m?.saknas ?? 0) === 0).toBe(haller);
      expect(m?.promille === 1000).toBe(haller);
    }
    expect(milstolpar(medKapital(Math.round(mal * 0.98)), forsiktig)[2]?.nadd).toBe(false);
    expect(milstolpar(medKapital(Math.round(mal * 1.02)), forsiktig)[2]?.nadd).toBe(true);
  });
});

describe("hallbarhetskarta", () => {
  const karta = hallbarhetskarta(hushall);
  it("has a row for each spending level and a cell for each year", () => {
    expect(karta.underskott).toHaveLength(karta.utgifter.length);
    for (const rad of karta.underskott) expect(rad).toHaveLength(karta.ar.length);
    expect(karta.utgifter).toContain(karta.planens.utgifter);
  });
  it("never gets worse by working longer or spending less", () => {
    const haller = karta.underskott.map((rad) => rad.map((x) => x === null));
    haller.forEach((rad, r) => {
      rad.forEach((ok, c) => {
        if (!ok) return;
        if (c + 1 < rad.length) expect(rad[c + 1]).toBe(true);
        if (r + 1 < haller.length) expect(haller[r + 1]?.[c]).toBe(true);
      });
    });
  });
  it("agrees with the plan itself in the plan's own cell", () => {
    const r = karta.utgifter.indexOf(karta.planens.utgifter);
    const c = karta.ar.indexOf(karta.planens.ar);
    if (c === -1) return;
    expect(karta.underskott[r]?.[c] === null).toBe(projiceraHushall(hushall).result.haller);
  });
});

describe("sparutrymme", () => {
  const svar = sparutrymme(hushall);
  it("is a saving with which the plan holds, and a hundred less does not", () => {
    if (svar.krav === null) throw new Error("the plan holds");
    const med = (kr: number) => ({
      ...hushall,
      personer: hushall.personer.map((p) => ({
        ...p,
        sparandePerAr: Math.round((p.sparandePerAr * kr) / svar.nu) as typeof p.sparandePerAr,
      })),
    });
    expect(svar.krav).toBeLessThanOrEqual(svar.nu);
    expect(projiceraHushall(med(svar.krav)).result.haller).toBe(true);
    if (svar.krav >= 100) expect(projiceraHushall(med(svar.krav - 100)).result.haller).toBe(false);
  });
  it("has no answer when the plan does not hold with today's saving", () => {
    expect(sparutrymme(medKapital(0)).krav === null).toBe(
      !projiceraHushall(medKapital(0)).result.haller,
    );
  });
});

describe("frihetskurva", () => {
  const nivaer = [0, 2000, 4000, 6000, 8000, 12000, 16000];
  const kurva = frihetskurva(hushall, nivaer);
  it("never gives a later year for a higher saving", () => {
    for (let i = 1; i < kurva.length; i += 1) {
      expect(kurva[i] ?? Infinity).toBeLessThanOrEqual(kurva[i - 1] ?? Infinity);
    }
  });
  it("passes through the plan's own point", () => {
    const nu = Math.round(hushall.personer.reduce((sum, p) => sum + p.sparandePerAr, 0) / 1200);
    expect(frihetskurva(hushall, [nu])[0]).toBe(tidigasteAr(hushall));
  });
});

describe("spending scaled in a plan whose spending changes", () => {
  it("scales the plan's spending and every change, so the year's spending moves by the same share", () => {
    const h: Hushall = {
      ...hushall,
      utgiftsandringar: [
        { franAr: hushall.startAr + 20, typ: "mindre", beloppPerAr: oreFromSek("120000") },
      ],
    };
    const hogre = medUtgiftsfaktor(h, rateFromDecimal("1.1"));
    const utg = (x: Hushall) => projiceraHushall(x).result.ar.map((y) => y.utgifter);
    const [fore, efter] = [utg(h), utg(hogre)];
    for (const i of [0, 25]) {
      expect((efter[i] ?? 0) / (fore[i] ?? 1)).toBeCloseTo(1.1, 4);
    }
    const stress = stresstester(h).find((t) => t.id === "hogre_utgifter");
    expect(stress?.haller).toBe(projiceraHushall(hogre).result.haller);
  });
});
