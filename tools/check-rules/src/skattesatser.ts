/**
 * Skatteverket's open data "Skattesatser per kommun": one row per församling and year with the
 * kommun, region, begravningsavgift and kyrkoavgift rates (CC0). Used by the importer that
 * writes packages/rules/data/<year>/skattesatser.ts and by the checker that compares the
 * stored rates with the source. See ADR 0006 and docs/data-sources.md.
 */
export const SKATTESATSER_DATASET =
  "https://skatteverket.entryscape.net/rowstore/dataset/c67b320b-ffee-4876-b073-dd9236cd2a99";

export interface Skattesatser {
  /** Kommun code (four digits) to the name as Skatteverket writes it. */
  readonly kommuner: Record<string, string>;
  readonly kommunalskatt: Record<string, string>;
  readonly regionskatt: Record<string, string>;
  readonly begravningsavgift: Record<string, string>;
  /** "<kommun code> <församling name>" to the kyrkoavgift rate. */
  readonly kyrkoavgift: Record<string, string>;
}

type Row = Record<string, string>;

function field(row: Row, name: string): string {
  const value = row[name];
  if (value === undefined || value.trim() === "") {
    throw new Error(`Skattesatser: a row has no "${name}"`);
  }
  return value.trim();
}

/** Turn the API rows for one year into rates per kommun and församling. Pure. */
export function normaliseSkattesatser(rows: readonly Row[]): Skattesatser {
  const out: Skattesatser = {
    kommuner: {},
    kommunalskatt: {},
    regionskatt: {},
    begravningsavgift: {},
    kyrkoavgift: {},
  };
  const set = (target: Record<string, string>, key: string, value: string, what: string): void => {
    const existing = target[key];
    if (existing !== undefined && existing !== value) {
      throw new Error(`Skattesatser: ${what} differs within ${key}: ${existing} and ${value}`);
    }
    target[key] = value;
  };
  for (const row of rows) {
    const kod = field(row, "församlings-kod").replace(/\s/g, "");
    if (!/^\d{4}$/.test(kod)) throw new Error(`Skattesatser: unexpected code "${kod}"`);
    set(out.kommuner, kod, field(row, "kommun"), "kommun name");
    set(out.kommunalskatt, kod, field(row, "kommunal-skatt"), "kommunalskatt");
    set(out.regionskatt, kod, field(row, "landstings-skatt"), "regionskatt");
    set(out.begravningsavgift, kod, field(row, "begravnings-avgift"), "begravningsavgift");
    set(
      out.kyrkoavgift,
      `${kod} ${field(row, "församling")}`,
      field(row, "kyrkoavgift"),
      "kyrkoavgift",
    );
  }
  const sorted = (record: Record<string, string>): Record<string, string> =>
    Object.fromEntries(Object.entries(record).sort(([a], [b]) => a.localeCompare(b, "sv")));
  return {
    kommuner: sorted(out.kommuner),
    kommunalskatt: sorted(out.kommunalskatt),
    regionskatt: sorted(out.regionskatt),
    begravningsavgift: sorted(out.begravningsavgift),
    kyrkoavgift: sorted(out.kyrkoavgift),
  };
}

/** Fetch every row for one year. */
export async function fetchSkattesatser(year: number): Promise<Skattesatser> {
  const rows: Row[] = [];
  const limit = 500;
  for (let offset = 0; ; offset += limit) {
    const url = `${SKATTESATSER_DATASET}?%C3%A5r=${String(year)}&_limit=${String(limit)}&_offset=${String(offset)}`;
    const response = await fetch(url, { headers: { "user-agent": "rules-checker" } });
    if (!response.ok) throw new Error(`${String(response.status)} from ${url}`);
    const page = ((await response.json()) as { results?: Row[] }).results ?? [];
    rows.push(...page);
    if (page.length < limit) break;
  }
  if (rows.length === 0) throw new Error(`Skattesatser: no rows for ${String(year)}`);
  return normaliseSkattesatser(rows);
}

/** Differences between stored and fetched tables, as readable lines. */
export function diffTable(
  name: string,
  stored: Readonly<Record<string, string>>,
  official: Readonly<Record<string, string>>,
): string[] {
  const out: string[] = [];
  for (const key of new Set([...Object.keys(stored), ...Object.keys(official)])) {
    const a = stored[key];
    const b = official[key];
    if (a === undefined)
      out.push(`${name} ${key}: missing in stored data, source says ${String(b)}`);
    else if (b === undefined) out.push(`${name} ${key}: stored ${a}, missing at the source`);
    else if (a !== b) out.push(`${name} ${key}: stored ${a}, source says ${b}`);
  }
  return out;
}
