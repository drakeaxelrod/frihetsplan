// Base amounts for 2027, checked against SCB's own calculation.
// Source: SCB statistiknyhet "Prisbasbeloppet för år 2027" (published 2026-07-15, read
// 2026-12-14): prisbasbeloppet is bastal 36 396 x jämförelsetal 1,6387 and the förhöjda
// prisbasbeloppet uses bastal 37 144, each rounded to the nearest hundred kronor.
// https://www.scb.se/hitta-statistik/statistik-efter-amne/priser-och-ekonomiska-tendenser/priser/konsumentprisindex-kpi/pong/statistiknyhet/prisbasbeloppet-for-ar-2027/
import { describe, expect, it } from "vitest";
import { sekFigure } from "../src/data";
import { applyRate, ore, oreFromSek, rateFromDecimal, roundToUnit } from "../src/money";

const jamforelsetal = rateFromDecimal("1.6387");
const hundredKronor = ore(10_000);
const fromBastal = (bastal: string) =>
  roundToUnit(
    applyRate(oreFromSek(bastal), jamforelsetal, "halfEven"),
    hundredKronor,
    "halfAwayFromZero",
  );

describe("basbelopp 2027", () => {
  it("prisbasbeloppet matches SCB's derivation", () => {
    expect(sekFigure(2027, "basbelopp.prisbasbelopp")).toBe(fromBastal("36396"));
    expect(sekFigure(2027, "basbelopp.prisbasbelopp")).toBe(oreFromSek("59600"));
  });

  it("förhöjda prisbasbeloppet matches SCB's derivation", () => {
    expect(sekFigure(2027, "basbelopp.forhojt_prisbasbelopp")).toBe(fromBastal("37144"));
    expect(sekFigure(2027, "basbelopp.forhojt_prisbasbelopp")).toBe(oreFromSek("60900"));
  });

  it("inkomstbasbeloppet is the amount the government set", () => {
    // Regeringen 2026-11-12: "Inkomstbasbeloppet för år 2027 har fastställts till 86 600 kronor."
    expect(sekFigure(2027, "basbelopp.inkomstbasbelopp")).toBe(oreFromSek("86600"));
  });
});

describe("data lookups", () => {
  it("throw for a year or figure that does not exist, with no fallback", () => {
    expect(() => sekFigure(1999, "basbelopp.prisbasbelopp")).toThrow(/No rules data/);
    expect(() => sekFigure(2027, "does.not.exist")).toThrow(/No figure/);
    expect(() => sekFigure(2027, "kapital.skattesats")).toThrow(/not a scalar in SEK/);
  });
});
