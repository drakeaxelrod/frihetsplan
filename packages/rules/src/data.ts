/**
 * Lookups into the rules data. The engine never falls back to another year: a missing year or
 * figure throws.
 */
import { DATA_YEARS } from "../data/index";
import type { Figure, ScalarFigure, TableFigure, Unit } from "./figure";
import { oreFromSek, rateFromDecimal, rateFromPercent, type Ore, type Rate } from "./money";

export function figure(year: number, id: string): Figure {
  const figures = DATA_YEARS[year];
  if (figures === undefined) {
    throw new RangeError(`No rules data for income year ${String(year)}`);
  }
  const found = figures.find((f) => f.id === id);
  if (found === undefined) {
    throw new RangeError(`No figure "${id}" for income year ${String(year)}`);
  }
  return found;
}

function scalar(year: number, id: string, unit: Unit): ScalarFigure {
  const f = figure(year, id);
  if (f.kind !== "scalar" || f.unit !== unit) {
    throw new TypeError(`Figure "${id}" (${String(year)}) is not a scalar in ${unit}`);
  }
  return f;
}

/** A SEK figure as öre. */
export function sekFigure(year: number, id: string): Ore {
  return oreFromSek(scalar(year, id, "SEK").value);
}

/** A percent figure as an exact rate. */
export function percentFigure(year: number, id: string): Rate {
  return rateFromPercent(scalar(year, id, "percent").value);
}

/** A multiplier figure (for example a number of base amounts) as an exact decimal. */
export function multiplierFigure(year: number, id: string): Rate {
  return rateFromDecimal(scalar(year, id, "multiplier").value);
}

/** A figure in whole years (for example an age). */
export function yearsFigure(year: number, id: string): number {
  return Number(scalar(year, id, "years").value);
}

function table(year: number, id: string, unit: Unit): TableFigure {
  const f = figure(year, id);
  if (f.kind !== "table" || f.unit !== unit) {
    throw new TypeError(`Figure "${id}" (${String(year)}) is not a table in ${unit}`);
  }
  return f;
}

function entries<T>(f: TableFigure, convert: (value: string) => T): (key: string) => T {
  return (key) => {
    const value = f.values[key];
    if (value === undefined) {
      throw new RangeError(`Figure "${f.id}" has no entry "${key}"`);
    }
    return convert(value);
  };
}

/** A table of multipliers; returns a lookup by key that throws on a missing key. */
export function multiplierTable(year: number, id: string): (key: string) => Rate {
  return entries(table(year, id, "multiplier"), rateFromDecimal);
}

export function percentTable(year: number, id: string): (key: string) => Rate {
  return entries(table(year, id, "percent"), rateFromPercent);
}

export function sekTable(year: number, id: string): (key: string) => Ore {
  return entries(table(year, id, "SEK"), oreFromSek);
}

/** The keys of a table figure, in the order they are written in the data. */
export function tableKeys(year: number, id: string): string[] {
  const f = figure(year, id);
  if (f.kind !== "table") throw new TypeError(`Figure "${id}" (${String(year)}) is not a table`);
  return Object.keys(f.values);
}
