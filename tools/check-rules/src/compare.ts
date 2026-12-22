/**
 * The pure part of the rule checker: parse what the official sources return and compare it
 * with the stored figures. No network here, so it can be tested with fixtures. See ADR 0006.
 */
import type { Figure } from "@frihetsplan/rules";

export interface Finding {
  /** "difference": stored and official values differ. "attention": a person should look. */
  readonly kind: "difference" | "attention";
  readonly message: string;
}

/** One row of Riksgälden's statslåneränta CSV. */
export interface StatslanerantaRow {
  readonly date: string;
  readonly rate: string;
}

/**
 * Parse Riksgälden's CSV: semicolon-separated, decimal comma, a BOM and a header first.
 * Returns decimal strings with a dot, in file order.
 */
export function parseStatslanerantaCsv(csv: string): StatslanerantaRow[] {
  const rows: StatslanerantaRow[] = [];
  for (const line of csv.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const [date, rate] = line.split(";");
    if (date === undefined || rate === undefined) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    rows.push({ date, rate: rate.trim().replace(",", ".") });
  }
  return rows;
}

/**
 * The rate that applied at the end of November the year before the income year: the latest
 * row dated on or before 30 November. Dates can repeat in the file; rows for the same date
 * must then agree.
 */
export function rateAtEndOfNovember(
  rows: readonly StatslanerantaRow[],
  incomeYear: number,
): string | undefined {
  const cutoff = `${String(incomeYear - 1)}-11-30`;
  const earliest = `${String(incomeYear - 1)}-11-01`;
  let best: StatslanerantaRow | undefined;
  for (const row of rows) {
    if (row.date > cutoff || row.date < earliest) continue;
    if (best === undefined || row.date > best.date) best = row;
  }
  return best?.rate;
}

function scalarValue(figures: readonly Figure[], id: string): string | undefined {
  const f = figures.find((x) => x.id === id);
  return f?.kind === "scalar" ? f.value : undefined;
}

/** Decimal strings are equal when they denote the same number ("2.50" and "2.5"). */
export function sameDecimal(a: string, b: string): boolean {
  const norm = (s: string) => (s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s);
  return norm(a) === norm(b);
}

export function compareScalar(
  year: number,
  figures: readonly Figure[],
  id: string,
  official: string | undefined,
  sourceName: string,
): Finding[] {
  const stored = scalarValue(figures, id);
  if (stored === undefined) return [];
  if (official === undefined) {
    return [
      { kind: "attention", message: `${String(year)} ${id}: no value found at ${sourceName}` },
    ];
  }
  if (sameDecimal(stored, official)) return [];
  return [
    {
      kind: "difference",
      message: `${String(year)} ${id}: stored ${stored}, ${sourceName} says ${official}`,
    },
  ];
}

/** Values per year from an SCB json-stat2 response with the dimensions ContentsCode and Tid. */
export function parseScbYearValues(json: unknown): Map<number, string> {
  const out = new Map<number, string>();
  const data = json as {
    value?: (number | null)[];
    dimension?: { Tid?: { category?: { index?: Record<string, number> } } };
  };
  const index = data.dimension?.Tid?.category?.index;
  if (index === undefined || data.value === undefined) return out;
  for (const [year, position] of Object.entries(index)) {
    const v = data.value[position];
    if (typeof v === "number") out.set(Number(year), String(v));
  }
  return out;
}

/** A law the engine cites, and the latest amendment that had been read when it was coded. */
export interface LawSnapshot {
  readonly sfs: string;
  readonly title: string;
  readonly amendedThrough: string;
}

export function compareLaw(snapshot: LawSnapshot, currentSubtitle: string | undefined): Finding[] {
  if (currentSubtitle === undefined) {
    return [{ kind: "attention", message: `Law ${snapshot.sfs}: could not read its status` }];
  }
  if (currentSubtitle.trim() === snapshot.amendedThrough) return [];
  return [
    {
      kind: "attention",
      message:
        `Law ${snapshot.sfs} (${snapshot.title}) has been amended: was "${snapshot.amendedThrough}", ` +
        `now "${currentSubtitle.trim()}". Check whether the paragraphs the engine cites changed, ` +
        "then update tools/check-rules/src/laws.ts.",
    },
  ];
}
