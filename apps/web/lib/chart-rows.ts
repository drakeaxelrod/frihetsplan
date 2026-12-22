import type { Hushallsar, Projektionsar } from "@frihetsplan/sim";

/** One year as the charts draw it. Amounts are öre. */
export interface ChartRow {
  readonly ar: number;
  /** The age shown on the axis: the person's, or the first person's in a household. */
  readonly alder: number;
  readonly lonEfterSkatt: number;
  readonly pensionEfterSkatt: number;
  /** Taken from the savings to live on. Zero while everyone works. */
  readonly uttag: number;
  readonly underskott: number;
  readonly tillgangarVidAretsSlut: number;
}

export function chartRow(row: Projektionsar): ChartRow {
  return {
    ar: row.ar,
    alder: row.alder,
    lonEfterSkatt: row.arbetar ? row.inkomstEfterSkatt : 0,
    pensionEfterSkatt: row.arbetar ? 0 : row.inkomstEfterSkatt,
    // While working, the only withdrawal is the ISK tax, which is not income to live on.
    uttag: row.arbetar ? 0 : row.uttag,
    underskott: row.underskott,
    tillgangarVidAretsSlut: row.tillgangarVidAretsSlut,
  };
}

export function hushallChartRow(row: Hushallsar): ChartRow {
  const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
  const allaArbetar = row.personer.every((p) => p.arbetar);
  return {
    ar: row.ar,
    alder: row.personer[0]?.alder ?? 0,
    lonEfterSkatt: sum(row.personer.map((p) => (p.arbetar ? p.inkomstEfterSkatt : 0))),
    pensionEfterSkatt: sum(row.personer.map((p) => (p.arbetar ? 0 : p.inkomstEfterSkatt))),
    uttag: allaArbetar ? 0 : sum(row.personer.map((p) => p.uttag)),
    underskott: row.underskott,
    tillgangarVidAretsSlut: row.tillgangarVidAretsSlut,
  };
}
