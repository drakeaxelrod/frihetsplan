// Fixtures are shaped like the real responses (read 2026-12-14) but hold arbitrary values.
import type { Figure } from "@frihetsplan/rules";
import { describe, expect, it } from "vitest";
import {
  compareLaw,
  compareScalar,
  parseScbYearValues,
  parseStatslanerantaCsv,
  rateAtEndOfNovember,
  sameDecimal,
} from "../src/compare";
import { diffPensionsaldrar, parsePensionsaldrar } from "../src/pensionsaldrar";
import { differences, engine, flatten, PERSONAS, request } from "../src/skatteverket-kalkyl";
import { diffTable, normaliseSkattesatser } from "../src/skattesatser";

const csv =
  "\uFEFFDatum;Räntesats %;Medelvärde hittills i år\r\n" +
  "2030-12-06;1,40;1,20\r\n" +
  "2030-11-29;1,35;1,19\r\n" +
  "2030-11-29;1,35;1,19\r\n" +
  "2030-11-22;1,30;1,18\r\n" +
  "2029-11-30;0,90;0,80\r\n";

describe("statslåneränta CSV", () => {
  const rows = parseStatslanerantaCsv(csv);

  it("parses rows, skipping the header and BOM", () => {
    expect(rows).toHaveLength(5);
    expect(rows[0]).toEqual({ date: "2030-12-06", rate: "1.40" });
  });

  it("picks the latest row on or before 30 November the year before", () => {
    expect(rateAtEndOfNovember(rows, 2031)).toBe("1.35");
    expect(rateAtEndOfNovember(rows, 2030)).toBe("0.90");
    expect(rateAtEndOfNovember(rows, 2029)).toBeUndefined();
  });
});

describe("SCB json-stat2", () => {
  it("maps years to values", () => {
    const json = {
      value: [111, 222],
      dimension: { Tid: { category: { index: { "2030": 0, "2031": 1 } } } },
    };
    expect([...parseScbYearValues(json)]).toEqual([
      [2030, "111"],
      [2031, "222"],
    ]);
    expect(parseScbYearValues({}).size).toBe(0);
  });
});

describe("comparisons", () => {
  const figures: Figure[] = [
    {
      kind: "scalar",
      id: "test.figure",
      value: "1.35",
      unit: "percent",
      appliesTo: { from: "2031-01-01", to: "2031-12-31" },
      source: { title: "Fixture", url: "https://www.scb.se/", readOn: "2031-01-01" },
    },
  ];

  it("treats equal decimals as equal", () => {
    expect(sameDecimal("1.350", "1.35")).toBe(true);
    expect(sameDecimal("100", "100")).toBe(true);
    expect(sameDecimal("100", "10")).toBe(false);
  });

  it("reports nothing when stored and official agree or the figure is not stored", () => {
    expect(compareScalar(2031, figures, "test.figure", "1.35", "X")).toEqual([]);
    expect(compareScalar(2031, figures, "test.other", "9", "X")).toEqual([]);
  });

  it("reports a difference and a missing official value", () => {
    expect(compareScalar(2031, figures, "test.figure", "1.40", "X")[0]?.kind).toBe("difference");
    expect(compareScalar(2031, figures, "test.figure", undefined, "X")[0]?.kind).toBe("attention");
  });

  it("reports an amended law", () => {
    const law = { sfs: "2000:1", title: "Testlag", amendedThrough: "t.o.m. SFS 2030:10" };
    expect(compareLaw(law, "t.o.m. SFS 2030:10 ")).toEqual([]);
    expect(compareLaw(law, "t.o.m. SFS 2031:5")).toHaveLength(1);
    expect(compareLaw(law, undefined)).toHaveLength(1);
  });
});

describe("skattesatser", () => {
  const row = (forsamling: string, kyrko: string, kommunal = "20.5") => ({
    "församlings-kod": "01 23",
    kommun: "TESTKOMMUN",
    församling: forsamling,
    "kommunal-skatt": kommunal,
    "landstings-skatt": "11.0",
    "begravnings-avgift": "0.25",
    kyrkoavgift: kyrko,
  });

  it("groups rows per kommun and keeps kyrkoavgift per församling", () => {
    const s = normaliseSkattesatser([row("A FÖRSAMLING", "1.0"), row("B FÖRSAMLING", "1.1")]);
    expect(s.kommuner).toEqual({ "0123": "TESTKOMMUN" });
    expect(s.kommunalskatt).toEqual({ "0123": "20.5" });
    expect(s.kyrkoavgift).toEqual({ "0123 A FÖRSAMLING": "1.0", "0123 B FÖRSAMLING": "1.1" });
  });

  it("refuses rates that differ within a kommun", () => {
    expect(() =>
      normaliseSkattesatser([row("A FÖRSAMLING", "1.0"), row("B FÖRSAMLING", "1.1", "21")]),
    ).toThrow(/differs/);
  });

  it("lists differences between stored and official tables", () => {
    expect(diffTable("t", { a: "1", b: "2" }, { a: "1", b: "3", c: "4" })).toHaveLength(2);
    expect(diffTable("t", { a: "1" }, { a: "1" })).toEqual([]);
  });
});

describe("pensionsåldrar page", () => {
  // Shaped like the page (read 2026-12-15), with arbitrary ages.
  const html =
    "<h3>Född 1901</h3><p>Din riktålder: <strong>50 år</strong></p><p>Du kan tidigast ta ut " +
    "inkomstpension och premiepension från månaden du fyller: <b>45 år</b>.</p>" +
    "<h3>Född 1902 &ndash; 1910</h3><p>Din riktålder enligt prognosen: 51 år</p><p>Du kan enligt " +
    "prognos tidigast ta ut inkomstpension och premiepension från den månad du fyller 47 år.</p>" +
    "<h3>Född 1911, 1912 och 1913</h3><p>Din riktålder är: 52 år Du kan tidigast ta ut " +
    "inkomstpension och premiepension från 48 år.</p>";

  it("reads one row per block, with single years, ranges and lists", () => {
    expect(parsePensionsaldrar(html)).toEqual([
      { fran: 1901, till: 1901, riktalder: 50, tidigastUttag: 45 },
      { fran: 1902, till: 1910, riktalder: 51, tidigastUttag: 47 },
      { fran: 1911, till: 1913, riktalder: 52, tidigastUttag: 48 },
    ]);
  });

  it("fails loudly when the page no longer has the blocks", () => {
    expect(() => parsePensionsaldrar("<p>Ny sida</p>")).toThrow();
  });

  it("lists differences both ways", () => {
    const page = parsePensionsaldrar(html);
    expect(diffPensionsaldrar(page, page)).toEqual([]);
    const changed = page.map((k) => (k.fran === 1901 ? { ...k, riktalder: 51 } : k));
    expect(diffPensionsaldrar(page, changed)).toHaveLength(2);
  });
});

describe("comparison with Skatteverket's calculator", () => {
  // Shaped like the calculator's answer (read 2026-12-15), with arbitrary values.
  const answer = {
    leafs: [
      { apiText: "infoRuta", leafs: [{ apiText: "infoSlutligSkatt", value: "1000" }] },
      {
        apiText: "resultat",
        leafs: [
          { apiText: "kommunalInkomstskatt", value: "900", operator: "ADDITION" },
          { apiText: "lank", value: "https://skatteverket.se/x", fieldType: "LINK" },
          { apiText: "sats", value: "32,42" },
        ],
      },
    ],
  };

  it("reads the amount lines and skips links and rates", () => {
    expect(flatten(answer)).toEqual({ infoSlutligSkatt: 1000, kommunalInkomstskatt: 900 });
  });

  it("lists lines that differ, and treats a missing line as zero", () => {
    expect(differences({ kommunalInkomstskatt: 900, kyrkoavgift: 0 }, flatten(answer))).toEqual([]);
    expect(differences({ kommunalInkomstskatt: 901 }, flatten(answer))).toHaveLength(1);
    expect(differences({ jobbskatteavdrag: 5 }, flatten(answer))).toHaveLength(1);
  });

  it("builds a request and an engine answer for every persona", () => {
    for (const persona of PERSONAS) {
      const ours = engine(persona);
      expect(ours["slutligSkatt"], persona.namn).toBeGreaterThan(0);
      expect(JSON.stringify(request(persona, ours["schablonintaktIsk"] ?? null))).toContain(
        String(persona.fodelsear),
      );
    }
  });
});
