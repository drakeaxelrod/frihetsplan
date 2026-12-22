/**
 * Pension ages for a birth year: riktålder and the lowest age to start inkomstpension and
 * premiepension, as published by Pensionsmyndigheten (see data/pensionsaldrar.ts).
 */
import {
  PENSIONSALDRAR,
  PENSIONSALDRAR_SOURCE,
  type PensionsalderKohort,
} from "../data/pensionsaldrar";

export { PENSIONSALDRAR, PENSIONSALDRAR_SOURCE, type PensionsalderKohort };

/** The row for a birth year, or null when Pensionsmyndigheten's table does not cover it. */
export function pensionsaldrar(fodelsear: number): PensionsalderKohort | null {
  return PENSIONSALDRAR.find((k) => fodelsear >= k.fran && fodelsear <= k.till) ?? null;
}
