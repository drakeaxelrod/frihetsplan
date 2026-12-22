/**
 * Kapitalförsäkring (KF): avkastningsskatt.
 *
 * Rules: lag (1990:661) om avkastningsskatt på pensionsmedel 3 a, 3 b, 3 d and 9 §§, as
 * described on Skatteverket's page "Utländsk kapitalförsäkring" (read 2026-12-14).
 *
 * Who pays: for a foreign kapitalförsäkring the holder pays, through the income declaration,
 * and the rules below apply to the holder exactly. For a Swedish kapitalförsäkring the insurer
 * pays the tax on all its policies together and charges policyholders under the contract. For
 * those, the result here is an estimate of what one policy costs, and it is marked as such.
 *
 * Rounding: the skatteunderlag is rounded down to whole hundreds of kronor (3 d §, and
 * Skatteverket's John example). That rounding belongs to whoever pays the tax, so it is applied
 * for a foreign policy and not for the estimate of a Swedish one. Halving the premiums of the
 * second half of the year is rounded down to whole öre; no official source shows that case.
 */
import { percentFigure } from "./data";
import { schablonsatsFran } from "./isk";
import {
  addOre,
  applyRate,
  ore,
  rateFromDecimal,
  rateToString,
  roundToUnit,
  type Ore,
  type Rate,
} from "./money";
import type { Traced } from "./trace";

const HUNDRED_KRONOR = ore(10_000);
// Structural: premiums paid in the second half of the year count "till hälften".
const A_HALF = rateFromDecimal("0.5");

export interface KfAr {
  /** Value of the policy on 1 January. */
  readonly vardeVidAretsIngang: Ore;
  /** Premiums paid from January to June. */
  readonly premierForstaHalvaret: Ore;
  /** Premiums paid from July to December. */
  readonly premierAndraHalvaret: Ore;
}

/**
 * Kapitalunderlag: the value at the start of the year, plus the premiums of the first half of
 * the year in full and those of the second half at half value. The same amount is the
 * kapitalförsäkring underlag for the skattefria grundnivån (inkomstskattelagen 42 kap. 49 §).
 */
export function kfKapitalunderlag(ar: KfAr): Ore {
  for (const v of [ar.vardeVidAretsIngang, ar.premierForstaHalvaret, ar.premierAndraHalvaret]) {
    if (v < 0) throw new RangeError("Value and premiums cannot be negative");
  }
  return addOre(
    addOre(ar.vardeVidAretsIngang, ar.premierForstaHalvaret),
    applyRate(ar.premierAndraHalvaret, A_HALF, "floor"),
  );
}

/** Skatteunderlag for the one who pays the tax: kapitalunderlag times the rate, down to hundreds. */
export function kfSkatteunderlagFran(kapitalunderlag: Ore, sats: Rate): Ore {
  return roundToUnit(applyRate(kapitalunderlag, sats, "floor"), HUNDRED_KRONOR, "floor");
}

/** The rate applied to the kapitalunderlag for the year. */
export function kfSchablonsats(year: number): Rate {
  return schablonsatsFran(
    percentFigure(year, "statslaneranta.november_aret_fore"),
    percentFigure(year, "kf.skatteunderlag.tillagg"),
    percentFigure(year, "kf.skatteunderlag.golv"),
  );
}

export interface KfAvkastningsskatt {
  readonly kapitalunderlag: Ore;
  readonly skatteunderlag: Ore;
  readonly skatt: Ore;
  /** True for a Swedish policy: the insurer pays, and this is an estimate for one policy. */
  readonly uppskattning: boolean;
}

export function kfAvkastningsskatt(
  year: number,
  ar: KfAr,
  options: { readonly utlandsk: boolean },
): Traced<KfAvkastningsskatt> {
  const sats = kfSchablonsats(year);
  const skattesats = percentFigure(year, "kf.avkastningsskatt.skattesats");
  const kapitalunderlag = kfKapitalunderlag(ar);
  const skatteunderlag = options.utlandsk
    ? kfSkatteunderlagFran(kapitalunderlag, sats)
    : applyRate(kapitalunderlag, sats, "floor");
  const skatt = applyRate(skatteunderlag, skattesats, "floor");
  const uppskattning = !options.utlandsk;
  return {
    result: { kapitalunderlag, skatteunderlag, skatt, uppskattning },
    trace: [
      {
        kind: "kf.kapitalunderlag",
        year,
        figures: [],
        inputs: {
          varde_vid_arets_ingang: ar.vardeVidAretsIngang,
          premier_forsta_halvaret: ar.premierForstaHalvaret,
          premier_andra_halvaret: ar.premierAndraHalvaret,
          andra_halvaret_raknas_till: "half",
        },
        output: kapitalunderlag,
      },
      {
        kind: "kf.skatteunderlag",
        year,
        figures: [
          "statslaneranta.november_aret_fore",
          "kf.skatteunderlag.tillagg",
          "kf.skatteunderlag.golv",
        ],
        inputs: {
          kapitalunderlag,
          sats: rateToString(sats),
          avrundning: options.utlandsk
            ? "down to whole hundreds of kronor"
            : "none: the insurer rounds its total, not each policy",
        },
        output: skatteunderlag,
      },
      {
        kind: "kf.avkastningsskatt",
        year,
        figures: ["kf.avkastningsskatt.skattesats"],
        inputs: {
          skatteunderlag,
          skattesats: rateToString(skattesats),
          betalas_av: options.utlandsk ? "holder" : "insurer",
          uppskattning,
        },
        output: skatt,
      },
    ],
  };
}
