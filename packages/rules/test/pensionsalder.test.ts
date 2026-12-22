// Pension ages per birth year. Quotes are from Pensionsmyndigheten's page "Riktålder för allmän
// pension", read 2026-12-15:
// https://www.pensionsmyndigheten.se/ga-i-pension/planera-din-pension/pensionsaldrar-och-riktalder
import { describe, expect, it } from "vitest";
import { PENSIONSALDRAR, pensionsaldrar } from "../src/pensionsalder";

describe("pensionsaldrar", () => {
  it('född 1960: "Din riktålder: 67 år", inkomstpension tidigast "62 år"', () => {
    expect(pensionsaldrar(1960)).toMatchObject({
      riktalder: 67,
      riktalderBeslutad: true,
      tidigastUttag: 62,
    });
  });

  it('född 1965: decided ("född 1960–1965 är din riktålder bestämd"), "64 år (2029)"', () => {
    expect(pensionsaldrar(1965)).toMatchObject({
      riktalder: 67,
      riktalderBeslutad: true,
      tidigastUttag: 64,
    });
  });

  it('född 1966: "Din riktålder enligt prognosen: 67 år"; 64 "är beslutad och är ingen prognos"', () => {
    expect(pensionsaldrar(1966)).toMatchObject({
      riktalder: 67,
      riktalderBeslutad: false,
      tidigastUttag: 64,
      tidigastUttagBeslutad: true,
    });
  });

  it('född 1970 – 1981: "68 år", inkomstpension "från 65 år", both forecasts', () => {
    for (const year of [1970, 1975, 1981]) {
      expect(pensionsaldrar(year)).toMatchObject({
        riktalder: 68,
        riktalderBeslutad: false,
        tidigastUttag: 65,
        tidigastUttagBeslutad: false,
      });
    }
  });

  it('född 1985 – 1997: "69 år" and "66 år"; född 1998 – 2000: "70 år" and "66 år"', () => {
    expect(pensionsaldrar(1990)).toMatchObject({ riktalder: 69, tidigastUttag: 66 });
    expect(pensionsaldrar(1999)).toMatchObject({ riktalder: 70, tidigastUttag: 66 });
  });

  it("covers every birth year from 1958 to 2017 once, and nothing outside", () => {
    for (let year = 1958; year <= 2017; year += 1) {
      expect(
        PENSIONSALDRAR.filter((k) => year >= k.fran && year <= k.till),
        String(year),
      ).toHaveLength(1);
    }
    expect(pensionsaldrar(1957)).toBeNull();
    expect(pensionsaldrar(2018)).toBeNull();
  });

  it("ages never go down for later birth years", () => {
    for (let i = 1; i < PENSIONSALDRAR.length; i += 1) {
      const a = PENSIONSALDRAR[i - 1];
      const b = PENSIONSALDRAR[i];
      if (a === undefined || b === undefined) throw new Error("unreachable");
      expect(b.riktalder).toBeGreaterThanOrEqual(a.riktalder);
      expect(b.tidigastUttag).toBeGreaterThanOrEqual(a.tidigastUttag);
    }
  });
});
