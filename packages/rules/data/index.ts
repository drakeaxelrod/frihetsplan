import type { Figure } from "../src/figure";
import { figures2026 } from "./2026/index";
import { kommuner2026 } from "./2026/skattesatser";
import { figures2027 } from "./2027/index";
import { kommuner2027 } from "./2027/skattesatser";

/**
 * Every data year, keyed by income year. Add a year with the add-rule-year skill; figures with
 * the verify-figure skill.
 */
export const DATA_YEARS: Readonly<Record<number, readonly Figure[]>> = {
  2026: figures2026,
  2027: figures2027,
};

/** Kommun code to name, per income year (from Skatteverket's open data). */
export const KOMMUNER: Readonly<Record<number, Readonly<Record<string, string>>>> = {
  2026: kommuner2026,
  2027: kommuner2027,
};
