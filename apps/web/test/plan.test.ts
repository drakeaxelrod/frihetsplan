import { kommuner, oreFromSek } from "@frihetsplan/rules";
import { projiceraHushall } from "@frihetsplan/sim";
import { describe, expect, it } from "vitest";
import { tidigasteAr } from "../lib/malbild";
import {
  lasPlan,
  tolka,
  tomPerson,
  tomPlan,
  utan,
  utelamnat,
  type PersonData,
  type PlanData,
} from "../lib/plan";

const AR = 2027;
const kommun = kommuner(AR)[0]?.kod ?? "";

const person: PersonData = {
  ...tomPerson(),
  fodelsear: "1975",
  lon: "45 000",
  sparande: "5000",
  slutaVid: "63",
  isk: "1 200 000",
  pensioner: [
    { id: "p1", typ: "allman", franAlder: "67", tillAlder: "", perManad: "19000", avtal: "" },
    {
      id: "p2",
      typ: "tjanstepension",
      franAlder: "65",
      tillAlder: "75",
      perManad: "8000",
      avtal: "itp1",
    },
    { id: "p3", typ: "privat", franAlder: "", tillAlder: "", perManad: "", avtal: "" },
  ],
};
const plan: PlanData = { ...tomPlan(), personer: [person], kommun, utgifter: "28000" };

describe("tolka", () => {
  it("says what is missing in an empty plan, in the order of the form", () => {
    const t = tolka(tomPlan(), AR);
    expect(t.ok).toBe(false);
    if (t.ok) return;
    expect(t.saknas).toEqual(["födelseår", "ålder att sluta arbeta", "utgifter", "kommun"]);
  });

  it("turns monthly amounts into yearly ones and skips a pension without an amount", () => {
    const t = tolka(plan, AR);
    expect(t.ok).toBe(true);
    if (!t.ok) return;
    const [p] = t.plan.hushall.personer;
    expect(p?.lonPerAr).toBe(oreFromSek("540000"));
    expect(p?.sparandePerAr).toBe(oreFromSek("60000"));
    expect(t.plan.hushall.utgifterPerAr).toBe(oreFromSek("336000"));
    expect(p?.pensioner).toEqual([
      { namn: "allman", franAlder: 67, beloppPerAr: oreFromSek("228000") },
      { namn: "tjanstepension", franAlder: 65, tillAlder: 75, beloppPerAr: oreFromSek("96000") },
    ]);
    expect(t.plan.hushall.tillAr).toBe(1975 + 95);
    expect(t.plan.borsfall).toBeNull();
  });

  it("an ordinary account without a typed cost has no gain", () => {
    const t = tolka({ ...plan, personer: [{ ...person, afVarde: "300000" }] }, AR);
    expect(t.ok && t.plan.hushall.personer[0]?.af).toEqual({
      varde: oreFromSek("300000"),
      omkostnadsbelopp: oreFromSek("300000"),
    });
  });

  it("two people: the plan runs until the youngest reaches the age, and names who lacks what", () => {
    const yngre: PersonData = { ...person, fodelsear: "1980", slutaVid: "" };
    const t = tolka({ ...plan, personer: [person, yngre] }, AR);
    expect(t).toEqual({ ok: false, saknas: ["ålder att sluta arbeta (person 2)"] });
    const hel = tolka({ ...plan, personer: [person, { ...yngre, slutaVid: "60" }] }, AR);
    expect(hel.ok && hel.plan.hushall.tillAr).toBe(1980 + 95);
  });

  it("a fall in the markets happens the year the first person stops", () => {
    const t = tolka(
      {
        ...plan,
        borsfall: "30",
        personer: [person, { ...person, fodelsear: "1980", slutaVid: "60" }],
      },
      AR,
    );
    expect(t.ok && t.plan.borsfall?.ar).toBe(1975 + 63);
  });

  it("gives a plan the engine accepts", () => {
    const t = tolka(plan, AR);
    if (!t.ok) throw new Error("expected a complete plan");
    const [, mellan] = t.plan.avkastning;
    const { result } = projiceraHushall({ ...t.plan.hushall, realAvkastning: mellan });
    expect(result.ar).toHaveLength(1975 + 95 - AR + 1);
  });
});

describe("lasPlan", () => {
  it("reads back what was saved", () => {
    expect(lasPlan(JSON.parse(JSON.stringify(plan)))).toEqual(plan);
  });

  it("rejects other versions, wrong shapes and oversized text", () => {
    expect(lasPlan(null)).toBeNull();
    expect(lasPlan({ ...plan, version: 2 })).toBeNull();
    expect(lasPlan({ ...plan, personer: [] })).toBeNull();
    expect(lasPlan({ ...plan, personer: [person, person, person] })).toBeNull();
    expect(lasPlan({ ...plan, utgifter: 28000 })).toBeNull();
    expect(lasPlan({ ...plan, utgifter: "1".repeat(100) })).toBeNull();
    expect(lasPlan({ ...plan, personer: [{ ...person, sparaI: "bank" }] })).toBeNull();
    expect(lasPlan({ ...plan, personer: [{ ...person, ordning: "isk,isk,isk" }] })).toBeNull();
    expect(
      lasPlan({
        ...plan,
        personer: [{ ...person, pensioner: [{ ...person.pensioner[0], avtal: "x" }] }],
      }),
    ).toBeNull();
  });

  it("drops fields it does not know", () => {
    expect(lasPlan({ ...plan, extra: "x" })).toEqual(plan);
  });
});

describe("tolka, guards", () => {
  it("refuses a saving that is larger than the wage after tax", () => {
    const t = tolka({ ...plan, personer: [{ ...person, lon: "30000", sparande: "29000" }] }, AR);
    expect(t).toEqual({ ok: false, saknas: ["sparande: det är större än lönen efter skatt"] });
  });
});

describe("one-off amounts", () => {
  const h = (ar: string, belopp: string, typ: "in" | "ut" = "in") => ({
    id: `h${ar}${typ}`,
    typ,
    ar,
    belopp,
    namn: "",
  });

  it("are read as whole amounts in their year, and an untouched row is left out", () => {
    const t = tolka(
      { ...plan, handelser: [h("2035", "400 000"), h("2040", "150000", "ut"), h("", "")] },
      AR,
    );
    expect(t.ok && t.plan.hushall.handelser).toEqual([
      { ar: 2035, typ: "in", belopp: oreFromSek("400000") },
      { ar: 2040, typ: "ut", belopp: oreFromSek("150000") },
    ]);
  });

  it("a row with a year but no amount has to be finished", () => {
    const t = tolka({ ...plan, handelser: [h("2035", "")] }, AR);
    expect(t.ok).toBe(false);
    expect(!t.ok && t.saknas).toEqual(["år och belopp för varje engångsbelopp"]);
  });

  it("a year that has passed is left out, and a year after the plan is refused", () => {
    const gammal = tolka({ ...plan, handelser: [h(String(AR - 1), "1000")] }, AR);
    expect(gammal.ok && gammal.plan.hushall.handelser).toBeUndefined();
    const sen = tolka({ ...plan, handelser: [h("2099", "1000")] }, AR);
    expect(sen.ok).toBe(false);
  });

  it("survive saving and reading, and a plan saved without them still reads", () => {
    const med = { ...plan, handelser: [h("2035", "400 000")] };
    expect(lasPlan(JSON.parse(JSON.stringify(med)))).toEqual(med);
    expect(lasPlan(JSON.parse(JSON.stringify(plan)))).toEqual(plan);
    expect(lasPlan({ ...med, handelser: [{ ...h("2035", "1"), typ: "annat" }] })).toBeNull();
  });
});

describe("saying that one has none of something", () => {
  it("is an answer: the notice about it goes away, and it survives saving", () => {
    const utanTjp = { ...plan, personer: [{ ...person, pensioner: [] }] };
    expect(utelamnat(utanTjp).map((u) => u.ingen.sak)).toContain("tjanstepension");
    const efter = utan(utanTjp, 0, "tjanstepension");
    expect(utelamnat(efter).map((u) => u.ingen.sak)).not.toContain("tjanstepension");
    expect(lasPlan(JSON.parse(JSON.stringify(efter)))).toEqual(efter);
    expect(utan({ ...plan, personer: [{ ...person, lon: "" }] }, 0, "lon").personer[0]?.lon).toBe(
      "0",
    );
  });
});

describe("how history is used", () => {
  it("is the historical periods unless another way is chosen, and survives saving", () => {
    const med = { ...plan, aktieandel: "70" };
    const t = tolka(med, AR);
    expect(t.ok && t.plan.historik?.metod).toBe("historisk");
    const block = { ...med, historikmetod: "block" as const };
    const u = tolka(block, AR);
    expect(u.ok && u.plan.historik?.metod).toBe("block");
    expect(lasPlan(JSON.parse(JSON.stringify(block)))).toEqual(block);
    expect(lasPlan({ ...med, historikmetod: "annat" })).toEqual(med);
  });
});

describe("an age at which the saving stops", () => {
  const med = (sparaTill: string, over: Partial<PersonData> = {}): PlanData => ({
    ...plan,
    personer: [{ ...person, sparaTill, ...over }],
  });
  const forsta = (data: PlanData) => {
    const t = tolka(data, AR);
    if (!t.ok) throw new Error(t.saknas.join(", "));
    const p = t.plan.hushall.personer[0];
    if (!p) throw new Error("one person");
    return p;
  };
  const sluta = Number(person.slutaVid);
  const alderNu = AR - Number(person.fodelsear);
  it("is passed on, also when it is at or after the age to stop working", () => {
    expect(forsta(med(String(sluta - 5))).sparaTillAlder).toBe(sluta - 5);
    expect(forsta(med(String(sluta))).sparaTillAlder).toBe(sluta);
    expect(forsta(med("")).sparaTillAlder).toBeUndefined();
    expect(forsta(plan).sparaTillAlder).toBeUndefined();
  });
  it("already reached is the same as saving nothing, and is passed on as that", () => {
    const p = forsta(med(String(alderNu)));
    expect(p.sparandePerAr).toBe(0);
    expect(p.sparaTillAlder).toBeUndefined();
    expect(forsta(med(String(alderNu + 1))).sparandePerAr).toBeGreaterThan(0);
  });
  it("is asked for again when it is not an age", () => {
    const t = tolka(med("abc"), AR);
    expect(t.ok).toBe(false);
    if (!t.ok) expect(t.saknas).toEqual(["ålder att sluta spara"]);
  });
  it("is asked for again when it is not an age a person saves at", () => {
    for (const fel of ["5", "17", "99", "999"]) {
      const t = tolka(med(fel), AR);
      expect(t.ok).toBe(false);
      if (!t.ok) expect(t.saknas).toEqual(["ålder att sluta spara"]);
    }
  });
  it("survives saving, and a plan saved without it still reads", () => {
    expect(lasPlan(JSON.parse(JSON.stringify(med("50"))))).toEqual(med("50"));
    expect(lasPlan(JSON.parse(JSON.stringify(plan)))).toEqual(plan);
  });
  it("holds when the earliest year is searched for: a later stop does not bring the saving back", () => {
    // The same saving age with two ages to stop working gives the same earliest year.
    const tidigt = forsta(med(String(alderNu + 2), { slutaVid: String(alderNu + 2) }));
    const sent = forsta(med(String(alderNu + 2), { slutaVid: String(alderNu + 12) }));
    const hushall = (p: typeof tidigt) => {
      const t = tolka(plan, AR);
      if (!t.ok) throw new Error("plan");
      return { ...t.plan.hushall, realAvkastning: t.plan.avkastning[1], personer: [p] };
    };
    expect(tidigasteAr(hushall(tidigt))).toBe(tidigasteAr(hushall(sent)));
  });
});

describe("spending that changes", () => {
  const hushall = (data: PlanData, ar = AR) => {
    const t = tolka(data, ar);
    if (!t.ok) throw new Error(t.saknas.join(", "));
    return t.plan;
  };
  const andring = (ar: string, belopp: string, typ: "mindre" | "mer" = "mindre") => ({
    id: `u${ar}${typ}`,
    typ,
    ar,
    belopp,
    namn: "Bolånet betalt",
  });
  it("a change is passed on per year, in year order, and an empty row is left out", () => {
    const p = hushall({
      ...plan,
      utgiftsandringar: [
        andring("2050", "1 000", "mer"),
        andring("2040", "6 000"),
        andring("", ""),
      ],
    });
    expect(p.hushall.utgiftsandringar).toEqual([
      { franAr: 2040, typ: "mindre", beloppPerAr: oreFromSek("72000") },
      { franAr: 2050, typ: "mer", beloppPerAr: oreFromSek("12000") },
    ]);
    expect(hushall(plan).hushall.utgiftsandringar).toBeUndefined();
  });
  it("a change that has started already counts from the plan's first year", () => {
    // The plan is read again each new year: a change from this year must not fall away then.
    const data = { ...plan, utgiftsandringar: [andring(String(AR), "6000")] };
    expect(hushall(data, AR - 1).hushall.utgiftsandringar?.[0]?.franAr).toBe(AR);
    expect(hushall(data, AR).hushall.utgiftsandringar?.[0]?.franAr).toBe(AR);
    const tidigare = { ...plan, utgiftsandringar: [andring(String(AR - 3), "6000")] };
    expect(hushall(tidigare).hushall.utgiftsandringar?.[0]?.franAr).toBe(AR);
  });
  it("lower spending from a year on gives an earlier or equal earliest year", () => {
    const utan = hushall(plan);
    const med = hushall({ ...plan, utgiftsandringar: [andring("2045", "8000")] });
    const ar = (p: typeof utan) =>
      tidigasteAr({ ...p.hushall, realAvkastning: p.avkastning[1] }) ?? Infinity;
    expect(ar(med)).toBeLessThanOrEqual(ar(utan));
  });
  it("asks again for a half-typed change, a year after the plan and a decrease past zero", () => {
    const halv = tolka({ ...plan, utgiftsandringar: [andring("2040", "")] }, AR);
    expect(halv.ok).toBe(false);
    if (!halv.ok) expect(halv.saknas).toEqual(["år och belopp för varje ändring av utgifterna"]);
    expect(tolka({ ...plan, utgiftsandringar: [andring("2190", "1000")] }, AR).ok).toBe(false);
    const forStor = tolka({ ...plan, utgiftsandringar: [andring("2040", "99000")] }, AR);
    expect(forStor.ok).toBe(false);
    if (!forStor.ok) {
      expect(forStor.saknas).toEqual([
        "ändring av utgifterna: minskningen är större än utgifterna det året",
      ]);
    }
  });
  it("two changes from the same year are judged together, in either order", () => {
    // Spending 28 000: 30 000 less and 10 000 more the same year is 8 000 a month, not below zero.
    const ner = andring("2040", "30000");
    const upp = andring("2040", "10000", "mer");
    for (const rader of [
      [ner, upp],
      [upp, ner],
    ]) {
      expect(tolka({ ...plan, utgiftsandringar: rader }, AR).ok).toBe(true);
    }
  });
  it("survives saving, a link and a file, and rows with the same id are refused", () => {
    const data: PlanData = {
      ...plan,
      utgiftsandringar: [andring("2040", "6000"), andring("2050", "2000", "mer")],
    };
    expect(lasPlan(JSON.parse(JSON.stringify(data)))).toEqual(data);
    expect(
      lasPlan({ ...data, utgiftsandringar: [{ ...andring("2040", "1"), typ: "annat" }] }),
    ).toBeNull();
    expect(
      lasPlan({ ...data, utgiftsandringar: [andring("2040", "1"), andring("2040", "2")] }),
    ).toBeNull();
  });
});
