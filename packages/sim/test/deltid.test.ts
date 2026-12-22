// Working less. The pension side is checked against figures the authorities publish for 2027:
// "Det innebär att den högsta pensionsgrundande inkomsten 2027 är 649 500 kronor" and the
// highest allmän pensionsavgift 48 900 kronor (Pensionsmyndigheten, "Så beräknas din pension",
// read 2026-12-21), and 16 and 2,5 percent of the pensionsunderlag (socialförsäkringsbalken
// 61 kap. 6 §). The household is invented.
import { oreFromSek, rateFromDecimal, subOre, sumOre } from "@frihetsplan/rules";
import { describe, expect, it } from "vitest";
import { deltid, pensionsrattPerAr } from "../src/deltid";

const AR = 2027;
const bas = {
  year: AR,
  fodelsear: 1985,
  kommunalSkattesats: rateFromDecimal("0.32"),
  begravningsavgiftssats: rateFromDecimal("0.003"),
};
const kr = (s: string) => oreFromSek(s);

describe("pensionsrattPerAr", () => {
  it("50 000 kr a month: 7 % avgift off, then 16 % and 2,5 %", () => {
    // 600 000 - 42 000 = 558 000. 16 % = 89 280, 2,5 % = 13 950.
    expect(pensionsrattPerAr(AR, kr("600000"))).toBe(kr("103230"));
  });
  it("is the same for every wage above the ceiling: 649 500 kr of pensionsgrundande inkomst", () => {
    // 16 % of 649 500 = 103 920; 2,5 % = 16 237,50, rounded down to 16 237.
    expect(pensionsrattPerAr(AR, kr("960000"))).toBe(kr("120157"));
    expect(pensionsrattPerAr(AR, kr("768000"))).toBe(kr("120157"));
  });
});

describe("deltid", () => {
  const r = deltid({
    ...bas,
    lonPerArHeltid: kr("600000"),
    andel: rateFromDecimal("0.8"),
    avtal: "itp1",
  }).result;

  it("80 % of 50 000 kr a month is 40 000 kr a month", () => {
    expect(r.deltid.lon).toBe(kr("480000"));
    expect(r.skillnad.lon).toBe(kr("120000"));
  });
  it("the pay after tax falls by less than the pay before tax", () => {
    expect(r.skillnad.efterSkatt).toBeGreaterThan(0);
    expect(r.skillnad.efterSkatt).toBeLessThan(r.skillnad.lon);
    expect(r.heltid.efterSkatt).toBe(subOre(r.heltid.lon, r.heltid.skatt));
  });
  it("pension rights fall with the pensionsgrundande inkomst", () => {
    // 480 000 - 33 600 = 446 400. 16 % = 71 424, 2,5 % = 11 160. 103 230 - 82 584 = 20 646.
    expect(r.deltid.pensionsgrundandeInkomst).toBe(kr("446400"));
    expect(r.deltid.pensionsratt).toBe(kr("82584"));
    expect(r.skillnad.pensionsratt).toBe(kr("20646"));
  });
  it("the ITP 1 premium falls by 4,5 % of the wage given up, below the threshold", () => {
    expect(r.heltid.tjanstepensionspremie).toBe(kr("27000"));
    expect(r.skillnad.tjanstepensionspremie).toBe(kr("5400"));
    expect(r.overIntjanandetaket).toBe(false);
  });

  it("above the ceiling the rights for allmän pension do not change, but the premium does", () => {
    // 80 000 kr a month, down to 80 %: both wages are above the ceiling for pension rights.
    // ITP 1: the whole cut of 192 000 kr is in the 30 % band.
    const hog = deltid({
      ...bas,
      lonPerArHeltid: kr("960000"),
      andel: rateFromDecimal("0.8"),
      avtal: "itp1",
    }).result;
    expect(hog.skillnad.pensionsratt).toBe(0);
    expect(hog.overIntjanandetaket).toBe(true);
    expect(hog.skillnad.tjanstepensionspremie).toBe(kr("57600"));
  });

  it("without an agreement, or with one that has no premium rates, the premium is left out", () => {
    const utan = deltid({ ...bas, lonPerArHeltid: kr("600000"), andel: rateFromDecimal("0.5") });
    expect(utan.result.skillnad.tjanstepensionspremie).toBeNull();
    const itp2 = deltid({
      ...bas,
      lonPerArHeltid: kr("600000"),
      andel: rateFromDecimal("0.5"),
      avtal: "itp2",
    });
    expect(itp2.result.heltid.tjanstepensionspremie).toBeNull();
  });

  it("full time against full time is no difference, and the share has to be a share", () => {
    const samma = deltid({ ...bas, lonPerArHeltid: kr("600000"), andel: rateFromDecimal("1") });
    expect(sumOre(Object.values(samma.result.skillnad).filter((v) => v !== null))).toBe(0);
    for (const andel of ["0", "1.2"]) {
      expect(() =>
        deltid({ ...bas, lonPerArHeltid: kr("600000"), andel: rateFromDecimal(andel) }),
      ).toThrow(RangeError);
    }
  });

  it("shows its working for both working times and for the difference", () => {
    const t = deltid({ ...bas, lonPerArHeltid: kr("600000"), andel: rateFromDecimal("0.8") });
    expect(t.trace.map((s) => s.kind)).toEqual([
      "deltid.arbetstid",
      "deltid.arbetstid",
      "deltid.skillnad",
    ]);
  });

  it("someone born 1937 or earlier earns no pension rights (59 kap. 6 §)", () => {
    const gammal = deltid({
      ...bas,
      fodelsear: 1937,
      lonPerArHeltid: kr("600000"),
      andel: rateFromDecimal("0.8"),
    }).result;
    expect(gammal.heltid.pensionsgrundandeInkomst).toBe(0);
    expect(gammal.heltid.pensionsratt).toBe(0);
    expect(gammal.skillnad.pensionsratt).toBe(0);
    expect(gammal.overIntjanandetaket).toBe(false);
  });

  it("the ceiling flag turns on exactly where rights stop growing: 698 400 kr in 2027", () => {
    const flagga = (lon: string) =>
      deltid({ ...bas, lonPerArHeltid: kr(lon), andel: rateFromDecimal("0.9") }).result
        .overIntjanandetaket;
    expect(flagga("698399")).toBe(false);
    expect(flagga("698400")).toBe(true);
  });
});

describe("the lowest income that gives pension rights", () => {
  // 59 kap. 5 §: at least 42,3 percent of the prisbasbelopp. Pensionsmyndigheten gives the
  // limit as 25 211 kronor for 2027 and 25 042 kronor for 2026.
  it("below it nothing is earned, from it the usual shares", () => {
    expect(pensionsrattPerAr(AR, kr("25000"))).toBe(0);
    expect(pensionsrattPerAr(AR, kr("25200"))).toBe(0);
    expect(pensionsrattPerAr(AR, kr("25300"))).toBeGreaterThan(0);
    expect(pensionsrattPerAr(2026, kr("25000"))).toBe(0);
    expect(pensionsrattPerAr(2026, kr("25100"))).toBeGreaterThan(0);
  });
});
