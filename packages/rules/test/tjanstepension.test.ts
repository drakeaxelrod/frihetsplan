// Occupational pension payout limits. Law: inkomstskattelagen 58 kap. 10-11 §§, read word for
// word from https://data.riksdagen.se/dokument/sfs-1999-1229.text on 2026-12-15. Scheme rules:
// the ITP agreement text (PTK) and the SAF-LO bestämmelser (Fora) with AMF's terms.
import { describe, expect, it } from "vitest";
import {
  kontrolleraUttag,
  tidigasteAlderEnligtAvtal,
  tjanstepensionspremie,
  TJANSTEPENSIONSAVTAL,
} from "../src/tjanstepension";
import { oreFromSek } from "../src/money";

describe("kontrolleraUttag", () => {
  it('"Ålderspension får inte börja betalas ut innan den försäkrade fyller 55 år."', () => {
    expect(kontrolleraUttag(2027, { franAlder: 54, ar: 10 })).toEqual(["for_tidigt"]);
    expect(kontrolleraUttag(2027, { franAlder: 55, ar: 10 })).toEqual([]);
  });

  it('"Ålderspension får inte betalas ut under kortare tid än fem år."', () => {
    expect(kontrolleraUttag(2027, { franAlder: 58, ar: 4 })).toEqual(["for_kort_tid"]);
    expect(kontrolleraUttag(2027, { franAlder: 58, ar: 5 })).toEqual([]);
  });

  it('"Om utbetalningarna ska upphöra när den försäkrade fyller 65 år ... kortare tid än tre år."', () => {
    expect(kontrolleraUttag(2027, { franAlder: 62, ar: 3 })).toEqual([]);
    expect(kontrolleraUttag(2027, { franAlder: 63, ar: 2 })).toEqual(["for_kort_tid"]);
    // Three years that do not end at 65 are too short.
    expect(kontrolleraUttag(2027, { franAlder: 60, ar: 3 })).toEqual(["for_kort_tid"]);
  });

  it("lifelong payout has no period to check", () => {
    expect(kontrolleraUttag(2027, { franAlder: 60, ar: null })).toEqual([]);
  });

  it('SAF-LO: "Utbetalningstiden kan vara mellan 5 och 20 år eller livsvarig."', () => {
    expect(kontrolleraUttag(2027, { franAlder: 60, ar: 20, avtal: "saf_lo" })).toEqual([]);
    expect(kontrolleraUttag(2027, { franAlder: 60, ar: 21, avtal: "saf_lo" })).toEqual([
      "for_lang_tid",
    ]);
  });

  it('ITP 1 has no three-year exception: "Har du ITP 1 är den kortaste tiden 5 år."', () => {
    expect(kontrolleraUttag(2027, { franAlder: 62, ar: 3, avtal: "itp1" })).toEqual([
      "for_kort_tid",
    ]);
    expect(kontrolleraUttag(2027, { franAlder: 61, ar: 4, avtal: "itp1" })).toEqual([
      "for_kort_tid",
    ]);
  });

  it("SAF-LO allows under five years to 65 only on conditions, which are flagged", () => {
    expect(kontrolleraUttag(2027, { franAlder: 62, ar: 3, avtal: "saf_lo" })).toEqual([
      "sarskilda_villkor",
    ]);
    expect(kontrolleraUttag(2027, { franAlder: 63, ar: 2, avtal: "saf_lo" })).toEqual([
      "for_kort_tid",
    ]);
  });

  it("ITP 1: at least five years, and no longest period is stated", () => {
    expect(kontrolleraUttag(2027, { franAlder: 60, ar: 4, avtal: "itp1" })).toEqual([
      "for_kort_tid",
    ]);
    expect(kontrolleraUttag(2027, { franAlder: 60, ar: 30, avtal: "itp1" })).toEqual([]);
  });
});

describe("the other schemes", () => {
  it('ITP 2: "tidigast från 55 års ålder", "dock minst 60 månader (fem år)"', () => {
    expect(kontrolleraUttag(2027, { franAlder: 55, ar: 5, avtal: "itp2" })).toEqual([]);
    expect(kontrolleraUttag(2027, { franAlder: 62, ar: 3, avtal: "itp2" })).toEqual([
      "for_kort_tid",
    ]);
  });

  it('AKAP-KR: "dock tidigast från 62 års ålder", "dock som lägst 10 år"', () => {
    expect(kontrolleraUttag(2027, { franAlder: 61, ar: null, avtal: "akap_kr" })).toEqual([
      "for_tidigt",
    ]);
    expect(kontrolleraUttag(2027, { franAlder: 62, ar: 9, avtal: "akap_kr" })).toEqual([
      "for_kort_tid",
    ]);
    expect(kontrolleraUttag(2027, { franAlder: 62, ar: 10, avtal: "akap_kr" })).toEqual([]);
  });

  it("AKAP-KR follows the lowest age for state pension minus two years", () => {
    // Born 1965: lowest age 64 (decided), so 62. Born 1975: 65 by the forecast, so 63.
    expect(tidigasteAlderEnligtAvtal("akap_kr", 1965)).toBe(62);
    expect(tidigasteAlderEnligtAvtal("akap_kr", 1975)).toBe(63);
    expect(
      kontrolleraUttag(2027, { franAlder: 62, ar: null, avtal: "akap_kr", fodelsear: 1975 }),
    ).toEqual(["for_tidigt"]);
    // Without a birth year only the fixed age can be checked.
    expect(tidigasteAlderEnligtAvtal("akap_kr", undefined)).toBe(62);
  });

  it("PA 16 avdelning I: from the lowest age for state pension, at least ten years", () => {
    expect(tidigasteAlderEnligtAvtal("pa16_avd1", 1990)).toBe(66);
    expect(
      kontrolleraUttag(2027, { franAlder: 65, ar: 10, avtal: "pa16_avd1", fodelsear: 1990 }),
    ).toEqual(["for_tidigt"]);
    expect(
      kontrolleraUttag(2027, { franAlder: 66, ar: 9, avtal: "pa16_avd1", fodelsear: 1990 }),
    ).toEqual(["for_kort_tid"]);
  });

  it('PA 16 avdelning II: "fyller 63 år", at least ten years for individuell ålderspension', () => {
    expect(kontrolleraUttag(2027, { franAlder: 62, ar: null, avtal: "pa16_avd2" })).toEqual([
      "for_tidigt",
    ]);
    expect(kontrolleraUttag(2027, { franAlder: 63, ar: 10, avtal: "pa16_avd2" })).toEqual([]);
  });

  it("schemes without an ordinary age say so", () => {
    expect(TJANSTEPENSIONSAVTAL.akap_kr.ordinarieAlder).toBeNull();
    expect(TJANSTEPENSIONSAVTAL.itp2.ordinarieAlder).toBe(65);
  });
});

describe("scheme facts", () => {
  it("ITP 1 is paid from 66 by default, and from 67 from 2028; SAF-LO from 65", () => {
    expect(TJANSTEPENSIONSAVTAL.itp1.ordinarieAlder).toBe(66);
    expect(TJANSTEPENSIONSAVTAL.itp1.kommandeOrdinarieAlder).toEqual({
      alder: 67,
      franDatum: "2028-01-01",
    });
    expect(TJANSTEPENSIONSAVTAL.saf_lo.ordinarieAlder).toBe(65);
  });

  it("every scheme names its sources", () => {
    for (const avtal of Object.values(TJANSTEPENSIONSAVTAL)) {
      expect(avtal.kallor.length).toBeGreaterThan(0);
      for (const k of avtal.kallor) expect(k.url).toMatch(/^https:\/\//);
    }
  });
});

// Premiums. ITP 1: the agreement text (PTK), punkt 7.1, and Collectum's page "Aktuella premier
// och basbelopp" (https://collectum.se/avtal-och-faktura/faktura-och-premier/aktuella-premier-och-basbelopp),
// read 2026-12-21: "4,5 % upp till 54 125 kr/mån" and "30 % mellan 54 125 kr/mån och
// 216 500 kr/mån" (2027), "4,5 % upp till 52 125 kr/mån" and "30 % mellan 52 125 kr/mån och
// 208 500 kr/mån" (2026).
describe("tjanstepensionspremie", () => {
  const perAr = (krPerManad: number) => oreFromSek(String(krPerManad * 12));
  const premie = (year: number, avtal: "itp1" | "saf_lo" | "akap_kr", lon: number, alder = 40) =>
    tjanstepensionspremie(year, avtal, perAr(lon), alder)?.result;

  it("ITP 1 2027: 4,5 % up to 54 125 kr a month", () => {
    // 54 125 x 12 = 649 500; 4,5 % = 29 227,50 kr.
    expect(premie(2027, "itp1", 54_125)).toBe(oreFromSek("29227.50"));
    expect(premie(2027, "itp1", 40_000)).toBe(oreFromSek("21600"));
  });

  it("ITP 1 2027: 30 % between 54 125 and 216 500 kr a month, nothing above", () => {
    // 60 000 kr a month: 29 227,50 + 30 % of (720 000 - 649 500) = 29 227,50 + 21 150.
    expect(premie(2027, "itp1", 60_000)).toBe(oreFromSek("50377.50"));
    // At the cap: 29 227,50 + 30 % of (2 598 000 - 649 500) = 29 227,50 + 584 550.
    expect(premie(2027, "itp1", 216_500)).toBe(oreFromSek("613777.50"));
    expect(premie(2027, "itp1", 300_000)).toBe(premie(2027, "itp1", 216_500));
  });

  it("ITP 1 2026: the threshold is 52 125 kr a month", () => {
    // 52 125 x 12 = 625 500; 4,5 % = 28 147,50 kr. One krona a month above adds 30 % of 12 kr.
    expect(premie(2026, "itp1", 52_125)).toBe(oreFromSek("28147.50"));
    expect(premie(2026, "itp1", 52_126)).toBe(oreFromSek("28151.10"));
  });

  it("ITP 1 is paid from 25 until the month before 66", () => {
    expect(premie(2027, "itp1", 40_000, 24)).toBeUndefined();
    expect(premie(2027, "itp1", 40_000, 25)).toBe(oreFromSek("21600"));
    expect(premie(2027, "itp1", 40_000, 65)).toBe(oreFromSek("21600"));
    expect(premie(2027, "itp1", 40_000, 66)).toBeUndefined();
  });

  it("AKAP-KR: 6 % up to the threshold and 31,5 % above (SKR, § 3)", () => {
    // 40 000 kr a month: 6 % of 480 000. 60 000 kr a month in 2027: 6 % of 649 500 plus
    // 31,5 % of 70 500 = 38 970 + 22 207,50.
    expect(premie(2027, "akap_kr", 40_000)).toBe(oreFromSek("28800"));
    expect(premie(2027, "akap_kr", 60_000)).toBe(oreFromSek("61177.50"));
  });

  it("SAF-LO 2026: what reaches the pension, after Fora's fee of 1,5 %", () => {
    // Fora's own table on the page ("Foras förmedlingsavgift på 1,5 procent har dragits av"):
    // 20 000 kr a month gives 10 638 kr a year, 30 000 gives 15 960, 40 000 gives 21 276 and
    // 60 000 gives 55 656. Fora rounds per month and the engine per year, so they agree to
    // within a few kronor, not to the krona.
    for (const [lon, enligtFora] of [
      [20_000, 10_638],
      [30_000, 15_960],
      [40_000, 21_276],
      [60_000, 55_656],
    ] as const) {
      const vart = (premie(2026, "saf_lo", lon) ?? 0) / 100;
      expect(Math.abs(vart - enligtFora)).toBeLessThan(7);
    }
    // 40 000 kr a month by hand: 4,5 % of 480 000 = 21 600; less 1,5 % = 21 276.
    expect(premie(2026, "saf_lo", 40_000)).toBe(oreFromSek("21276"));
  });

  it("SAF-LO is computed for 2026 only, and not above 30 inkomstbasbelopp", () => {
    expect(premie(2027, "saf_lo", 30_000)).toBeUndefined();
    expect(premie(2026, "saf_lo", 250_000)).toBeUndefined();
    // No cap was read, so none is shown in the working.
    const t = tjanstepensionspremie(2026, "saf_lo", perAr(30_000), 40);
    expect(t?.trace[0]?.inputs).not.toHaveProperty("tak_per_ar");
    expect(premie(2026, "saf_lo", 30_000, 21)).toBeUndefined();
    expect(premie(2026, "saf_lo", 30_000, 65)).toBeUndefined();
  });

  it("AKAP-KR is computed up to 69, and a premium too small to be credited counts as nothing", () => {
    // § 3 with 32 a § LAS: the two rates apply until 69; from then it is 6 % on everything,
    // which the engine does not compute.
    expect(premie(2027, "akap_kr", 60_000, 65)).toBe(oreFromSek("61177.50"));
    expect(premie(2027, "akap_kr", 60_000, 68)).toBe(oreFromSek("61177.50"));
    expect(premie(2027, "akap_kr", 60_000, 69)).toBeUndefined();
    // 1 000 kr a month: 6 % of 12 000 = 720 kr a year, 360 kr a half year. The floor is
    // 0,75 % of 86 600 = 649,50 kr a half year, so it is paid out as cash.
    expect(premie(2027, "akap_kr", 1_000)).toBe(0);
    // 2 000 kr a month: 1 440 kr a year, 720 kr a half year, above the floor.
    expect(premie(2027, "akap_kr", 2_000)).toBe(oreFromSek("1440"));
  });

  it("refuses a negative wage and has nothing for a year that was not verified", () => {
    expect(() => tjanstepensionspremie(2027, "itp1", oreFromSek("-1000"), 40)).toThrow(RangeError);
    expect(tjanstepensionspremie(2028, "itp1", perAr(40_000), 40)).toBeNull();
  });

  it("schemes that are not premium-based throughout have no premium here", () => {
    expect(tjanstepensionspremie(2027, "itp2", perAr(40_000), 40)).toBeNull();
    expect(tjanstepensionspremie(2027, "pa16_avd1", perAr(40_000), 40)).toBeNull();
  });

  it("shows its working", () => {
    const t = tjanstepensionspremie(2027, "itp1", perAr(60_000), 40);
    expect(t?.trace[0]?.inputs).toMatchObject({
      grans_per_ar: oreFromSek("649500"),
      lon_over_gransen: oreFromSek("70500"),
    });
  });
});
