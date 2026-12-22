// The result of a plan rendered to text: the two questions are answered separately, and a
// calculation that leaves something out says so.
import { kommuner } from "@frihetsplan/rules";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PlanResultat } from "../components/PlanResultat";
import { tolka, tomPerson, tomPlan, utelamnat, type PlanData, utan } from "../lib/plan";

const AR = 2027;
const plan: PlanData = {
  ...tomPlan(),
  kommun: kommuner(AR).find((k) => k.namn === "MALMÖ")?.kod ?? kommuner(AR)[0]?.kod ?? "",
  utgifter: "23000",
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
        { id: "p2", typ: "tjanstepension", franAlder: "", tillAlder: "", perManad: "", avtal: "" },
      ],
    },
  ],
};

function render(data: PlanData): string {
  const t = tolka(data, AR);
  if (!t.ok) throw new Error(`incomplete: ${t.saknas.join(", ")}`);
  return renderToString(
    <PlanResultat
      plan={t.plan}
      regelAr={AR}
      utelamnat={utelamnat(data)}
      onGaTill={() => undefined}
      onIngen={() => undefined}
    />,
  ).replace(/<!-- -->/g, "");
}

describe("PlanResultat", () => {
  const html = render(plan);

  it("asks about the chosen age and about the earliest year as two questions", () => {
    expect(html).toContain("Kan du sluta vid 60 år, 2044?");
    expect(html).toContain("När kan du tidigast sluta om pengarna ska räcka till 2079?");
    expect(html).toContain("Om du slutar som planerat");
    expect(html).toContain("Tidigaste möjliga slutår");
  });

  it("says that the three assumptions are not probabilities", () => {
    expect(html).toContain("inga sannolikheter");
  });

  it("names what the calculation leaves out, and stops when it is filled in", () => {
    expect(html).toContain("Just nu räknar planen utan det här");
    expect(html).toContain("Jag har ingen tjänstepension");
    expect(html).toContain("Ingen tjänstepension är ifylld");
    const medTjp = render({
      ...plan,
      personer: plan.personer.map((p) => ({
        ...p,
        pensioner: p.pensioner.map((x) =>
          x.typ === "tjanstepension" ? { ...x, franAlder: "65", perManad: "8000" } : x,
        ),
      })),
    });
    expect(medTjp).not.toContain("Just nu räknar planen utan det här");
    // Saying "I have none" is an answer too, and the notice goes away.
    expect(render(utan(plan, 0, "tjanstepension"))).not.toContain("Preliminärt");
  });
});

describe("utelamnat", () => {
  it("treats an explicit zero as an answer and an empty field as missing", () => {
    const tom = utelamnat({
      ...plan,
      personer: [{ ...tomPerson(), fodelsear: "1984", slutaVid: "60" }],
    });
    expect(tom.map((u) => u.falt)).toEqual([
      "plan-p1-lon",
      "plan-p1-isk",
      "plan-p1-p1-belopp",
      "plan-p1-p2-belopp",
    ]);
    const noll = utelamnat({
      ...plan,
      personer: [{ ...tomPerson(), fodelsear: "1984", slutaVid: "60", lon: "0", isk: "0" }],
    });
    expect(noll.map((u) => u.falt)).toEqual(["plan-p1-p1-belopp", "plan-p1-p2-belopp"]);
  });

  it("leads with the earliest age under the middle assumption and the range around it", () => {
    const html = render(plan);
    expect(html).toMatch(/class="verdict-figure">60 år</);
    expect(html).toContain("Tidigaste beräknade ålder att sluta arbeta");
    expect(html).toContain("2044 · Mellanantagandet");
    // The range is carried by the scale: one point per assumption, and the age in the plan.
    expect(html).toContain("Gynnsam: 57 år. Mellan: 60 år. Försiktig: 64 år. I planen står 60 år.");
  });

  it("does not answer a flat no while the plan is still missing wage and savings", () => {
    const tom = render({
      ...plan,
      personer: plan.personer.map((p) => ({ ...p, lon: "", sparande: "", isk: "", pensioner: [] })),
    });
    expect(tom).toContain("Det behövs några fler uppgifter för en rättvisande beräkning.");
    expect(tom).not.toContain("Nej. Pengarna tar slut");
  });
});
