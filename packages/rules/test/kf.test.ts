// Kapitalförsäkring. Worked example from Skatteverket's page "Utländsk kapitalförsäkring",
// read 2026-12-14:
// https://www.skatteverket.se/privat/skatter/forsakringar/utlandskakapitalforsakringarochpensionsforsakringar/utlandskkapitalforsakring.4.3684199413c956649b57c4b.html
// The example (John) is for income year 2025, which is not in the data, so it is tested through
// the pure functions with the rate the page states.
import { describe, expect, it } from "vitest";
import { skattefriGrundnivaAvdrag } from "../src/isk";
import {
  kfAvkastningsskatt,
  kfKapitalunderlag,
  kfSchablonsats,
  kfSkatteunderlagFran,
} from "../src/kf";
import { applyRate, ore, oreFromSek, rateFromPercent, rateToString } from "../src/money";

const kr = (s: string) => oreFromSek(s);

describe("Skatteverket's example: John (income year 2025)", () => {
  // "Värdet på kapitalförsäkringen den 1 januari 2025 är 100 000 kronor." Premiums: 50 000 in
  // the first half of the year and 100 000 in the second half.
  const kapitalunderlag = kfKapitalunderlag({
    vardeVidAretsIngang: kr("100000"),
    premierForstaHalvaret: kr("50000"),
    premierAndraHalvaret: kr("100000"),
  });

  it('"Kapitalunderlaget på 200 000 kronor"', () => {
    expect(kapitalunderlag).toBe(kr("200000"));
  });

  // "Statslåneräntan var 1,96 procent." plus 1 procentenhet.
  // "200 000 kronor × 2,96 procent = 5 920 kronor, avrundas nedåt till 5 900 kronor."
  const skatteunderlag = kfSkatteunderlagFran(kapitalunderlag, rateFromPercent("2.96"));

  it("skatteunderlag is 5 900 kronor, rounded down to hundreds", () => {
    expect(skatteunderlag).toBe(kr("5900"));
  });

  it('"Han ska betala 1 770 kronor i avkastningsskatt (5 900 kronor × 30 procent)."', () => {
    expect(applyRate(skatteunderlag, rateFromPercent("30"), "floor")).toBe(kr("1770"));
  });
});

// No official example for these years on 2026-12-14; the amounts are our own arithmetic from
// the verified figures.
describe("from the year's data, no official example", () => {
  const ar = {
    vardeVidAretsIngang: kr("100000"),
    premierForstaHalvaret: kr("50000"),
    premierAndraHalvaret: kr("100000"),
  };

  it("the rate is statslåneräntan plus one percentage point", () => {
    expect(rateToString(kfSchablonsats(2026))).toBe("0.0355");
    expect(rateToString(kfSchablonsats(2027))).toBe("0.0388");
  });

  it("foreign policy 2027: 200 000 x 3,88 % = 7 760, down to 7 700; 30 % is 2 310", () => {
    const r = kfAvkastningsskatt(2027, ar, { utlandsk: true });
    expect(r.result.skatteunderlag).toBe(kr("7700"));
    expect(r.result.skatt).toBe(kr("2310"));
    expect(r.result.uppskattning).toBe(false);
  });

  it("Swedish policy 2027: an estimate, without the rounding to hundreds", () => {
    const r = kfAvkastningsskatt(2027, ar, { utlandsk: false });
    expect(r.result.skatteunderlag).toBe(kr("7760"));
    expect(r.result.skatt).toBe(kr("2328"));
    expect(r.result.uppskattning).toBe(true);
    expect(r.trace.at(-1)?.inputs["betalas_av"]).toBe("insurer");
  });

  it("the kapitalunderlag is also the underlag for the skattefria grundnivån", () => {
    const r = skattefriGrundnivaAvdrag(2027, {
      iskSchablonintakter: [],
      kfUnderlag: kfKapitalunderlag(ar),
    });
    expect(r.result.kfDel).toBe(kr("7760"));
  });

  it("rejects negative amounts", () => {
    expect(() => kfKapitalunderlag({ ...ar, premierAndraHalvaret: ore(-1) })).toThrow();
  });
});
