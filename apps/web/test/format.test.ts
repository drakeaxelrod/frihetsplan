import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDecimal,
  formatKr,
  formatRate,
  formatWholeKr,
  parseKronor,
  titleCase,
} from "../lib/format";

describe("parseKronor", () => {
  it("reads whole kronor with or without spaces", () => {
    expect(parseKronor("450 000")).toBe(45_000_000);
    expect(parseKronor("450000")).toBe(45_000_000);
    expect(parseKronor("450\u00a0000 kr")).toBe(45_000_000);
    expect(parseKronor("0")).toBe(0);
  });

  it("rejects everything else", () => {
    for (const bad of ["", "abc", "-5", "12,50", "1e6", "9999999999999"]) {
      expect(parseKronor(bad), bad).toBeUndefined();
    }
  });
});

describe("formatting", () => {
  it("formats kronor, with öre only when there are any", () => {
    expect(formatKr(1_234_500)).toBe("12\u00a0345\u00a0kr");
    expect(formatKr(96_750)).toBe("967,50\u00a0kr");
    expect(formatWholeKr(215_961_836)).toBe("2\u00a0159\u00a0618\u00a0kr");
  });

  it("formats rates as percent", () => {
    expect(formatRate("0.3084")).toBe("30,84 %");
    expect(formatRate("0.0388")).toBe("3,88 %");
    expect(formatRate("0.3")).toBe("30 %");
    expect(formatRate("0.00293")).toBe("0,293 %");
    expect(formatRate("1")).toBe("100 %");
    expect(formatRate("0")).toBe("0 %");
  });

  it("formats figure values and dates", () => {
    expect(formatDecimal("59600")).toBe("59\u00a0600");
    expect(formatDecimal("2.88")).toBe("2,88");
    expect(formatDate("2026-12-14")).toBe("14 december 2026");
  });

  it("writes names the way people read them", () => {
    expect(titleCase("UPPLANDS-BRO")).toBe("Upplands-Bro");
    expect(titleCase("ADOLF FREDRIKS FÖRSAMLING")).toBe("Adolf Fredriks församling");
    expect(titleCase("ÖSTRA GÖINGE")).toBe("Östra Göinge");
  });
});
