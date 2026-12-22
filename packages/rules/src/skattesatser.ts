/**
 * Tax rates per kommun and församling, from Skatteverket's open data "Skattesatser per kommun"
 * (imported into data/<year>/skattesatser.ts, see ADR 0006).
 */
import { KOMMUNER } from "../data/index";
import { percentTable, tableKeys } from "./data";
import { addRates, type Rate } from "./money";

export interface Kommun {
  /** Four digits: two for the län, two for the kommun. */
  readonly kod: string;
  /** The name as Skatteverket writes it, in capitals. */
  readonly namn: string;
}

/** Every kommun for the income year, sorted by name. */
export function kommuner(year: number): Kommun[] {
  const names = KOMMUNER[year];
  if (names === undefined) throw new RangeError(`No kommuner for income year ${String(year)}`);
  return Object.entries(names)
    .map(([kod, namn]) => ({ kod, namn }))
    .sort((a, b) => a.namn.localeCompare(b.namn, "sv"));
}

export interface KommunSkattesatser {
  readonly kommunalskatt: Rate;
  readonly regionskatt: Rate;
  /** Kommun plus region: "skattesatsen för kommunal inkomstskatt". */
  readonly kommunalSkattesats: Rate;
  readonly begravningsavgiftssats: Rate;
}

export function skattesatserForKommun(year: number, kod: string): KommunSkattesatser {
  const kommunalskatt = percentTable(year, "kommunalskatt.kommun")(kod);
  const regionskatt = percentTable(year, "kommunalskatt.region")(kod);
  return {
    kommunalskatt,
    regionskatt,
    kommunalSkattesats: addRates(kommunalskatt, regionskatt),
    begravningsavgiftssats: percentTable(year, "begravningsavgift.kommun")(kod),
  };
}

/** Names of the församlingar in a kommun, sorted. */
export function forsamlingar(year: number, kod: string): string[] {
  const prefix = `${kod} `;
  return tableKeys(year, "kyrkoavgift.forsamling")
    .filter((key) => key.startsWith(prefix))
    .map((key) => key.slice(prefix.length))
    .sort((a, b) => a.localeCompare(b, "sv"));
}

/** Kyrkoavgift to Svenska kyrkan for a församling. */
export function kyrkoavgiftssats(year: number, kod: string, forsamling: string): Rate {
  return percentTable(year, "kyrkoavgift.forsamling")(`${kod} ${forsamling}`);
}
