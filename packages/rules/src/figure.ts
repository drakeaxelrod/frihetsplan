/**
 * The shape of one sourced figure in packages/rules/data/<year>/, and the validator that every
 * data year must pass. See docs/rules-engine.md and docs/decisions/0002 and 0003.
 */
import { isDecimalString } from "./money";

export type Unit = "SEK" | "percent" | "multiplier" | "years" | "months";

/** YYYY-MM-DD */
export type IsoDate = string;

export interface Source {
  readonly title: string;
  /** https URL on an accepted official domain (see ACCEPTED_SOURCE_DOMAINS). */
  readonly url: string;
  /** The date the source was read, YYYY-MM-DD. */
  readonly readOn: IsoDate;
}

interface FigureBase {
  /** Stable id, used in traces and saved plans. Lowercase, dot-separated, no å ä ö. */
  readonly id: string;
  readonly unit: Unit;
  readonly appliesTo: { readonly from: IsoDate; readonly to: IsoDate };
  readonly source: Source;
  readonly notes?: string;
}

/** One value. `value` is a decimal string exactly as the source states it. */
export interface ScalarFigure extends FigureBase {
  readonly kind: "scalar";
  readonly value: string;
}

/** A keyed set of values under one source, for example a rate per municipality. */
export interface TableFigure extends FigureBase {
  readonly kind: "table";
  readonly values: Readonly<Record<string, string>>;
}

export type Figure = ScalarFigure | TableFigure;

/** Domains a figure may be cited from. Subdomains are accepted. See docs/rules-engine.md. */
export const ACCEPTED_SOURCE_DOMAINS: readonly string[] = [
  "skatteverket.se",
  // Skatteverket's open data portal.
  "skatteverket.entryscape.net",
  "pensionsmyndigheten.se",
  "riksgalden.se",
  "scb.se",
  "riksdagen.se",
  "regeringen.se",
  "rkrattsbaser.gov.se",
  "svenskforfattningssamling.se",
  "kammarkollegiet.se",
  "fi.se",
  "collectum.se",
  "fora.se",
  "spv.se",
  "pensionsvalet.se",
];

const ID = /^[a-z0-9_]+(\.[a-z0-9_]+)*$/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Check every figure for one income year. Returns a list of problems; empty means valid.
 * Pure: takes no clock, so it cannot check that readOn is not in the future.
 */
export function validateFigures(year: number, figures: readonly Figure[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  const yearStart = `${String(year)}-01-01`;
  const yearEnd = `${String(year)}-12-31`;

  for (const f of figures) {
    const where = `figure "${f.id}"`;
    if (!ID.test(f.id)) problems.push(`${where}: id must be lowercase dot-separated [a-z0-9_]`);
    if (seen.has(f.id)) problems.push(`${where}: duplicate id`);
    seen.add(f.id);

    const values = f.kind === "scalar" ? { value: f.value } : f.values;
    const entries = Object.entries(values);
    if (entries.length === 0) problems.push(`${where}: table has no values`);
    for (const [key, v] of entries) {
      if (!isDecimalString(v)) problems.push(`${where}: ${key} "${v}" is not a decimal string`);
    }

    const { from, to } = f.appliesTo;
    if (!isRealDate(from)) problems.push(`${where}: appliesTo.from "${from}" is not a date`);
    if (!isRealDate(to)) problems.push(`${where}: appliesTo.to "${to}" is not a date`);
    if (from > to) problems.push(`${where}: appliesTo.from is after appliesTo.to`);
    if (from > yearStart || to < yearEnd) {
      problems.push(`${where}: appliesTo must cover the whole income year ${String(year)}`);
    }

    if (f.source.title.trim() === "") problems.push(`${where}: source.title is empty`);
    if (!isRealDate(f.source.readOn)) problems.push(`${where}: source.readOn is not a date`);
    if (!isAcceptedUrl(f.source.url)) {
      problems.push(`${where}: source.url "${f.source.url}" is not https on an accepted domain`);
    }
  }
  return problems;
}

// Scheme, host and then end, path, query or fragment. The engine has no DOM or Node typings,
// so this does not use URL.
const HTTPS_URL = /^https:\/\/([a-z0-9.-]+)(?:[/?#]|$)/i;

export function isAcceptedUrl(url: string): boolean {
  const host = HTTPS_URL.exec(url)?.[1]?.toLowerCase();
  if (host === undefined) return false;
  return ACCEPTED_SOURCE_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
}

function isRealDate(s: string): boolean {
  const m = ISO_DATE.exec(s);
  if (!m) return false;
  const [, y, mo, d] = m.map(Number) as [number, number, number, number];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}
