// Ordinary accounts. Worked examples from Skatteverket's page "Räkna ut ditt omkostnadsbelopp",
// read 2026-12-14 (the sales in the examples are dated 2024; the rules are unchanged):
// https://www.skatteverket.se/privat/skatter/vardepapper/deklareraaktierochovrigavardepapper/omkostnadsbelopp.4.12815e4f14a62bc048fa7bc.html
import { describe, expect, it } from "vitest";
import { fondSchablonintakt, kapitalvinst, omkostnadsbeloppGenomsnitt } from "../src/af";
import { kapitalskatt } from "../src/isk";
import { ore, oreFromSek } from "../src/money";

const kr = (s: string) => oreFromSek(s);

describe("Skatteverket's example: Johan, schablonmetoden", () => {
  // "(600 aktier × 102 kronor) – courtage 200 kronor = 61 000 kronor"
  // "61 000 kronor × 20 procent = – 12 200 kronor"
  // "Johans vinst blir 48 800 kronor."
  const johan = kapitalvinst(2026, {
    ersattning: kr("61200"),
    utgifter: kr("200"),
    omkostnadsbelopp: "schablon",
  });

  it("sale price 61 000, omkostnadsbelopp 12 200, gain 48 800", () => {
    expect(johan.result.forsaljningspris).toBe(kr("61000"));
    expect(johan.result.omkostnadsbelopp).toBe(kr("12200"));
    expect(johan.result.vinst).toBe(kr("48800"));
    expect(johan.result.forlust).toBe(0);
  });

  it("the gain is capital income (the page states no tax amount; 30 % is 14 640)", () => {
    expect(kapitalskatt(2026, johan.result.vinst).result).toBe(kr("14640"));
  });
});

describe("Skatteverket's example: Natalia, genomsnittsmetoden", () => {
  // "Omkostnadsbeloppet för de sålda aktierna blir 34 700 kronor (100 aktier × 347 kronor)."
  // "Vid försäljningen gör Natalia en förlust på 28 700 kronor (6 000 − 34 700)."
  // The holding before the sale (240 shares with a total omkostnadsbelopp of 83 280 kronor)
  // was read through a summary of the page, not word for word.
  const omkostnad = omkostnadsbeloppGenomsnitt(kr("83280"), 240, 100);

  it("omkostnadsbelopp for 100 of 240 shares is 34 700", () => {
    expect(omkostnad).toBe(kr("34700"));
  });

  it("selling for 6 000 gives a loss of 28 700, returned as a loss", () => {
    const r = kapitalvinst(2026, {
      ersattning: kr("6000"),
      utgifter: ore(0),
      omkostnadsbelopp: omkostnad,
    });
    expect(r.result.vinst).toBe(0);
    expect(r.result.forlust).toBe(kr("28700"));
  });
});

describe("schablonintäkt on fund units", () => {
  // Skatteverket, "Fonder": "Schablonintäkten är 0,4 procent av fondandelarnas värde vid årets
  // ingång." "Den faktiska skatten blir 0,12 procent (0,4 × 30 procent) av värdet."
  it("0,4 % of the value, and 30 % of that is 0,12 % of the value", () => {
    const intakt = fondSchablonintakt(2026, kr("1000000"));
    expect(intakt.result).toBe(kr("4000"));
    expect(kapitalskatt(2026, intakt.result).result).toBe(kr("1200"));
  });

  it("is the same rule for 2027 (law text; no Skatteverket page for 2027 yet)", () => {
    expect(fondSchablonintakt(2027, kr("1000000")).result).toBe(kr("4000"));
  });
});

describe("input checks", () => {
  it("rejects selling more than is held and negative amounts", () => {
    expect(() => omkostnadsbeloppGenomsnitt(kr("100"), 10, 11)).toThrow();
    expect(() => fondSchablonintakt(2026, ore(-1))).toThrow();
    expect(() =>
      kapitalvinst(2026, { ersattning: ore(-1), utgifter: ore(0), omkostnadsbelopp: "schablon" }),
    ).toThrow();
  });
});
