import { DATA_YEARS } from "@frihetsplan/rules";

/** Income years the engine has data for, newest first. */
export const YEARS: number[] = Object.keys(DATA_YEARS)
  .map(Number)
  .sort((a, b) => b - a);

/** The year a calculator opens with: the newest. */
export const DEFAULT_YEAR: number = YEARS[0] ?? 0;
