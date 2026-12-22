/**
 * Ordinary accounts (aktie- och fondkonto, depå): gains on market-listed shares and fund units,
 * and the yearly schablonintäkt on fund holdings.
 *
 * Law: inkomstskattelagen 44 kap. 13 § (the gain), 48 kap. 7 § (genomsnittsmetoden), 48 kap.
 * 15 § (schablonmetoden), 42 kap. 43-44 §§ (schablonintäkt on funds), 65 kap. 7 § (tax rate).
 * Skatteverket: "Räkna ut ditt omkostnadsbelopp" and "Fonder". Read 2026-12-14.
 *
 * Scope: this file computes the gain or loss on a sale. How gains, losses and other capital
 * income net out, and what a deficit gives back, is in kapital.ts (`kapitalbeskattning`).
 *
 * Rounding: no official source read so far says how an average omkostnadsbelopp or the fund
 * schablonintäkt is rounded. The average is rounded to the nearest öre, and the schablonintäkt
 * down to whole kronor like the one for ISK. Both are listed as unverified for the year.
 */
import { percentFigure } from "./data";
import {
  applyRate,
  multiplyDivideOre,
  ore,
  rateToString,
  roundToUnit,
  subOre,
  type Ore,
} from "./money";
import type { Traced } from "./trace";

const ONE_KRONA = ore(100);
const ZERO = ore(0);

/**
 * Genomsnittsmetoden: the omkostnadsbelopp of the units sold is their share of the total
 * omkostnadsbelopp of all units of the same kind held before the sale.
 */
export function omkostnadsbeloppGenomsnitt(
  totaltOmkostnadsbelopp: Ore,
  antalFore: number,
  antalSalda: number,
): Ore {
  if (totaltOmkostnadsbelopp < 0 || antalSalda < 0 || antalSalda > antalFore) {
    throw new RangeError("Cannot sell more units than are held, and amounts cannot be negative");
  }
  return multiplyDivideOre(totaltOmkostnadsbelopp, antalSalda, antalFore, "halfAwayFromZero");
}

export interface Forsaljning {
  /** What the buyer paid, before selling costs. */
  readonly ersattning: Ore;
  /** Costs of the sale, for example courtage. */
  readonly utgifter: Ore;
  /**
   * The omkostnadsbelopp of the units sold (what they cost, including purchase courtage), or
   * "schablon" to use schablonmetoden, which is allowed for market-listed shares and funds.
   */
  readonly omkostnadsbelopp: Ore | "schablon";
}

export interface Kapitalvinst {
  /** Ersättning minus selling costs. */
  readonly forsaljningspris: Ore;
  readonly omkostnadsbelopp: Ore;
  /** Zero when the sale gave a loss. */
  readonly vinst: Ore;
  /** Zero when the sale gave a gain. See `kapitalbeskattning` for what a loss is worth. */
  readonly forlust: Ore;
}

/** Gain or loss on one sale of market-listed shares or fund units. */
export function kapitalvinst(year: number, forsaljning: Forsaljning): Traced<Kapitalvinst> {
  if (forsaljning.ersattning < 0 || forsaljning.utgifter < 0) {
    throw new RangeError("Amounts cannot be negative");
  }
  const forsaljningspris = subOre(forsaljning.ersattning, forsaljning.utgifter);
  const schablon = forsaljning.omkostnadsbelopp === "schablon";
  let omkostnadsbelopp: Ore;
  if (forsaljning.omkostnadsbelopp === "schablon") {
    const procent = percentFigure(year, "af.schablonmetoden.procent");
    omkostnadsbelopp = applyRate(forsaljningspris, procent, "floor");
  } else {
    if (forsaljning.omkostnadsbelopp < 0) throw new RangeError("Amounts cannot be negative");
    omkostnadsbelopp = forsaljning.omkostnadsbelopp;
  }
  const resultat = subOre(forsaljningspris, omkostnadsbelopp);
  const vinst = resultat > 0 ? resultat : ZERO;
  const forlust = resultat < 0 ? subOre(omkostnadsbelopp, forsaljningspris) : ZERO;
  return {
    result: { forsaljningspris, omkostnadsbelopp, vinst, forlust },
    trace: [
      {
        kind: "af.kapitalvinst",
        year,
        figures: schablon ? ["af.schablonmetoden.procent"] : [],
        inputs: {
          ersattning: forsaljning.ersattning,
          utgifter: forsaljning.utgifter,
          forsaljningspris,
          metod: schablon ? "schablonmetoden" : "actual omkostnadsbelopp",
          omkostnadsbelopp,
          forlust,
        },
        output: vinst,
      },
    ],
  };
}

/**
 * Schablonintäkt on fund units in an ordinary account: a percentage of the value of the units
 * owned at the start of the year. It is capital income, to be added to the person's other
 * capital income; it is not a tax in itself.
 */
export function fondSchablonintakt(year: number, vardeVidAretsIngang: Ore): Traced<Ore> {
  if (vardeVidAretsIngang < 0) throw new RangeError("Value cannot be negative");
  const procent = percentFigure(year, "fond.schablonintakt.procent");
  const result = roundToUnit(applyRate(vardeVidAretsIngang, procent, "floor"), ONE_KRONA, "floor");
  return {
    result,
    trace: [
      {
        kind: "fond.schablonintakt",
        year,
        figures: ["fond.schablonintakt.procent"],
        inputs: {
          varde_vid_arets_ingang: vardeVidAretsIngang,
          procent: rateToString(procent),
          avrundning: "down to whole kronor (not confirmed by an official source)",
        },
        output: result,
      },
    ],
  };
}
