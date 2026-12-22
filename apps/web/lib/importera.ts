import type { Avstamning } from "./uppfoljning";

/**
 * Reads several check-ins from pasted text or a CSV file: one row per date, with what the
 * accounts were worth that day. Nothing here knows a bank's or a broker's own export format;
 * the columns are the ones the page describes. The text never leaves the browser until the
 * user saves the rows they have looked at.
 */

export type Importrad = Omit<Avstamning, "id">;

export interface Importfel {
  /** Line number in the text, counted from 1. */
  readonly rad: number;
  readonly text: string;
}

export interface Importresultat {
  readonly rader: readonly Importrad[];
  readonly fel: readonly Importfel[];
}

type Kolumn = "datum" | "isk" | "kf" | "af" | "insatt";

const STANDARD: readonly Kolumn[] = ["datum", "isk", "kf", "af", "insatt"];
export const MAX_IMPORTRADER = 200;

const RUBRIKER: readonly [RegExp, Kolumn][] = [
  [/^(datum|date|dag)$/, "datum"],
  [/^(isk|investeringssparkonto)$/, "isk"],
  [/^(kf|kapitalforsakring)$/, "kf"],
  [/^(af|aktie-? ?och ?fondkonto|fondkonto|depa)$/, "af"],
  [/^(insatt|insattning|insattningar|sparat)$/, "insatt"],
];

const enkel = (text: string): string =>
  text
    .trim()
    .toLowerCase()
    .replace(/[åä]/g, "a")
    .replace(/ö/g, "o")
    .replace(/[^a-z0-9 -]/g, "");

/** The separator between columns: a tab if there is one, else a semicolon, else a comma. */
function skiljetecken(rad: string): string {
  if (rad.includes("\t")) return "\t";
  if (rad.includes(";")) return ";";
  return ",";
}

/** "2027-03-31", "31.3.2027" or "31/3/2027" as an ISO date, or null. */
export function tolkaDatum(text: string): string | null {
  const t = text.trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  const svensk = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(t);
  const [y, m, d] = iso
    ? [Number(iso[1]), Number(iso[2]), Number(iso[3])]
    : svensk
      ? [Number(svensk[3]), Number(svensk[2]), Number(svensk[1])]
      : [NaN, NaN, NaN];
  if (![y, m, d].every(Number.isInteger)) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

/** "1 234 567,50 kr" as whole kronor (the database stores whole kronor), or null. An empty cell is null too; the caller decides. */
export function tolkaBelopp(text: string): number | null {
  const t = text.replace(/\s/g, "").replace(/kr$/i, "");
  if (!/^\d+([.,]\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t.replace(",", ".")));
}

export function tolkaImport(text: string): Importresultat {
  const rader: Importrad[] = [];
  const fel: Importfel[] = [];
  const sedda = new Set<string>();
  let kolumner: readonly (Kolumn | null)[] = STANDARD;
  let forsta = true;

  text.split(/\r?\n/).forEach((rad, index) => {
    if (rad.trim() === "") return;
    const nr = index + 1;
    const celler = rad.split(skiljetecken(rad)).map((c) => c.trim().replace(/^"(.*)"$/, "$1"));
    if (forsta) {
      forsta = false;
      const namn = celler.map((c) => RUBRIKER.find(([m]) => m.test(enkel(c)))?.[1] ?? null);
      if (namn.includes("datum")) {
        kolumner = namn;
        return;
      }
    }
    if (rader.length >= MAX_IMPORTRADER) {
      if (!fel.some((f) => f.text.startsWith("Högst"))) {
        fel.push({ rad: nr, text: `Högst ${String(MAX_IMPORTRADER)} rader åt gången.` });
      }
      return;
    }
    const cell = (k: Kolumn): string => {
      const i = kolumner.indexOf(k);
      return i < 0 ? "" : (celler[i] ?? "");
    };
    const datum = tolkaDatum(cell("datum"));
    if (datum === null) {
      fel.push({ rad: nr, text: `Datumet "${cell("datum")}" går inte att läsa.` });
      return;
    }
    if (sedda.has(datum)) {
      fel.push({ rad: nr, text: `Datumet ${datum} finns på en tidigare rad.` });
      return;
    }
    const varden: Record<"isk" | "kf" | "af", number> = { isk: 0, kf: 0, af: 0 };
    let insatt: number | null = null;
    let trasig: string | null = null;
    for (const k of ["isk", "kf", "af", "insatt"] as const) {
      const c = cell(k);
      if (c === "") continue;
      const v = tolkaBelopp(c);
      if (v === null) {
        trasig = c;
        break;
      }
      if (k === "insatt") insatt = v;
      else varden[k] = v;
    }
    if (trasig !== null) {
      fel.push({ rad: nr, text: `Beloppet "${trasig}" går inte att läsa.` });
      return;
    }
    if (varden.isk + varden.kf + varden.af === 0) {
      fel.push({ rad: nr, text: "Raden har inget värde på något konto." });
      return;
    }
    sedda.add(datum);
    rader.push({
      datum,
      ...varden,
      ovrigt: 0,
      insatt,
      anteckning: null,
      // An imported row has no record of what was shown on its day.
      prognos_ar: null,
      prognos_regelar: null,
    });
  });

  return { rader: [...rader].sort((a, b) => a.datum.localeCompare(b.datum)), fel };
}
