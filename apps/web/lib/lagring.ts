import { lasPlan, type PlanData } from "./plan";
import type { Avstamning } from "./uppfoljning";

/**
 * Saved plans and check-ins live in the visitor's own browser (ADR 0023): nothing is sent to a
 * server and there are no accounts. The functions that change what is saved are pure and work
 * on a `Sparat` value; the thin layer at the end reads and writes localStorage. What is saved
 * can be taken out as a file and put back, which is also how it moves to another browser.
 */

export interface SparadPlan {
  readonly id: string;
  readonly namn: string;
  readonly regelAr: number;
  readonly andrad: string;
  /** When the plan was first saved: the day its figures describe. */
  readonly skapad: string;
  /** Null if what is stored is not a plan this version can read. */
  readonly data: PlanData | null;
}

interface Avstamningsrad extends Avstamning {
  readonly planId: string;
}

export interface Sparat {
  readonly version: 1;
  readonly planer: readonly SparadPlan[];
  readonly avstamningar: readonly Avstamningsrad[];
}

export const TOMT: Sparat = { version: 1, planer: [], avstamningar: [] };
export const MAX_PLANER = 20;
export const MAX_AVSTAMNINGAR = 600;
const NYCKEL = "frihetsplan.sparat.v1";
/** A file larger than this is not ours: twenty plans and six hundred check-ins are far below. */
const MAX_TECKEN = 2_000_000;

export type Sparsvar =
  | { readonly ok: true; readonly id: string }
  | { readonly ok: false; readonly fel: "for_manga" | "fel" };

function obj(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
const text = (v: unknown, max: number): string | null =>
  typeof v === "string" && v.length <= max ? v : null;
const tal = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1e12 ? v : null;
const datum = (v: unknown): string | null =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null;
const arKort = (v: unknown): number | null =>
  typeof v === "number" && Number.isInteger(v) && v >= 1900 && v <= 2200 ? v : null;

function lasSparadPlan(value: unknown): SparadPlan | null {
  const v = obj(value);
  const id = text(v?.["id"], 64);
  const namn = text(v?.["namn"], 80);
  const regelAr = arKort(v?.["regelAr"]);
  const skapad = datum(v?.["skapad"]);
  const andrad = datum(v?.["andrad"]);
  if (v === null || id === null || id === "" || namn === null || regelAr === null) return null;
  if (skapad === null || andrad === null) return null;
  return { id, namn, regelAr, skapad, andrad, data: lasPlan(v["data"]) };
}

function lasAvstamning(value: unknown): Avstamningsrad | null {
  const v = obj(value);
  const id = text(v?.["id"], 64);
  const planId = text(v?.["planId"], 64);
  const d = datum(v?.["datum"]);
  const [isk, kf, af, ovrigt] = ["isk", "kf", "af", "ovrigt"].map((k) => tal(v?.[k]));
  if (v === null || id === null || id === "" || planId === null || d === null) return null;
  if (isk == null || kf == null || af == null || ovrigt == null) return null;
  const insatt = v["insatt"] == null ? null : tal(v["insatt"]);
  const anteckning = v["anteckning"] == null ? null : text(v["anteckning"], 500);
  return {
    id,
    planId,
    datum: d.slice(0, 10),
    isk,
    kf,
    af,
    ovrigt,
    insatt,
    anteckning,
    prognos_ar: arKort(v["prognos_ar"]),
    prognos_regelar: arKort(v["prognos_regelar"]),
  };
}

/**
 * Reads what was saved, from storage or from a file someone chose. Anything that is not ours
 * gives null; rows that cannot be read are left out, as are check-ins without their plan and
 * whatever is over the limits.
 */
export function lasSparat(raw: string | null): Sparat | null {
  if (raw === null || raw.length > MAX_TECKEN) return null;
  let v: Record<string, unknown> | null;
  try {
    v = obj(JSON.parse(raw));
  } catch {
    return null;
  }
  if (v?.["version"] !== 1 || !Array.isArray(v["planer"]) || !Array.isArray(v["avstamningar"])) {
    return null;
  }
  const planer: SparadPlan[] = [];
  for (const rad of v["planer"]) {
    const p = lasSparadPlan(rad);
    if (p !== null && !planer.some((x) => x.id === p.id) && planer.length < MAX_PLANER) {
      planer.push(p);
    }
  }
  const avstamningar: Avstamningsrad[] = [];
  for (const rad of v["avstamningar"]) {
    const a = lasAvstamning(rad);
    if (
      a !== null &&
      planer.some((p) => p.id === a.planId) &&
      !avstamningar.some((x) => x.id === a.id || (x.planId === a.planId && x.datum === a.datum)) &&
      avstamningar.length < MAX_AVSTAMNINGAR
    ) {
      avstamningar.push(a);
    }
  }
  return { version: 1, planer, avstamningar };
}

/** The plans, the one changed last first. */
export function planerI(s: Sparat): SparadPlan[] {
  return [...s.planer].sort((a, b) => b.andrad.localeCompare(a.andrad));
}

/** Saves a new plan, or the plan with `id` if given. `nu` and `nyttId` come from the caller. */
export function medPlan(
  s: Sparat,
  plan: PlanData,
  namn: string,
  regelAr: number,
  id: string | null,
  nu: string,
  nyttId: string,
): { sparat: Sparat; svar: Sparsvar } {
  const kortNamn = namn.trim().slice(0, 80);
  if (id === null) {
    if (s.planer.length >= MAX_PLANER) return { sparat: s, svar: { ok: false, fel: "for_manga" } };
    const ny = { id: nyttId, namn: kortNamn, regelAr, skapad: nu, andrad: nu, data: plan };
    return { sparat: { ...s, planer: [...s.planer, ny] }, svar: { ok: true, id: nyttId } };
  }
  if (!s.planer.some((p) => p.id === id)) return { sparat: s, svar: { ok: false, fel: "fel" } };
  return {
    sparat: {
      ...s,
      planer: s.planer.map((p) =>
        p.id === id ? { ...p, namn: kortNamn, regelAr, andrad: nu, data: plan } : p,
      ),
    },
    svar: { ok: true, id },
  };
}

/** Without the plan and its check-ins. */
export function utanPlan(s: Sparat, id: string): Sparat {
  return {
    ...s,
    planer: s.planer.filter((p) => p.id !== id),
    avstamningar: s.avstamningar.filter((a) => a.planId !== id),
  };
}

export function avstamningarI(s: Sparat, planId: string): Avstamning[] {
  return s.avstamningar
    .filter((a) => a.planId === planId)
    .sort((a, b) => a.datum.localeCompare(b.datum))
    .map((rad) => {
      const a: Avstamning & { planId?: string } = { ...rad };
      delete a.planId;
      return a;
    });
}

export type Avstamningssvar = "ok" | "finns" | "for_manga" | "fel";

/** One check-in per plan and day. */
export function medAvstamning(
  s: Sparat,
  planId: string,
  a: Omit<Avstamning, "id">,
  nyttId: string,
): { sparat: Sparat; svar: Avstamningssvar } {
  if (!s.planer.some((p) => p.id === planId)) return { sparat: s, svar: "fel" };
  if (s.avstamningar.some((x) => x.planId === planId && x.datum === a.datum)) {
    return { sparat: s, svar: "finns" };
  }
  if (s.avstamningar.length >= MAX_AVSTAMNINGAR) return { sparat: s, svar: "for_manga" };
  return {
    sparat: { ...s, avstamningar: [...s.avstamningar, { ...a, id: nyttId, planId }] },
    svar: "ok",
  };
}

export function utanAvstamning(s: Sparat, id: string): Sparat {
  return { ...s, avstamningar: s.avstamningar.filter((a) => a.id !== id) };
}

// ---- The browser's storage. Each call reads what is there, so two tabs do not overwrite
// ---- each other's plans with an old copy.

function las(): Sparat {
  try {
    return lasSparat(window.localStorage.getItem(NYCKEL)) ?? TOMT;
  } catch {
    return TOMT;
  }
}

/** False when the browser refuses to store (private mode with storage off, or full). */
function skriv(s: Sparat): boolean {
  try {
    window.localStorage.setItem(NYCKEL, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

const nyttId = (): string =>
  typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${String(Date.now())}-${String(Math.random()).slice(2)}`;

export function hamtaPlaner(): SparadPlan[] {
  return planerI(las());
}

export function sparaPlan(
  plan: PlanData,
  namn: string,
  regelAr: number,
  id: string | null,
): Sparsvar {
  const { sparat, svar } = medPlan(
    las(),
    plan,
    namn,
    regelAr,
    id,
    new Date().toISOString(),
    nyttId(),
  );
  if (svar.ok && !skriv(sparat)) return { ok: false, fel: "fel" };
  return svar;
}

export function raderaPlan(id: string): boolean {
  return skriv(utanPlan(las(), id));
}

export function hamtaAvstamningar(planId: string): Avstamning[] {
  return avstamningarI(las(), planId);
}

export function sparaAvstamning(planId: string, a: Omit<Avstamning, "id">): Avstamningssvar {
  const { sparat, svar } = medAvstamning(las(), planId, a, nyttId());
  if (svar === "ok" && !skriv(sparat)) return "fel";
  return svar;
}

export function raderaAvstamning(id: string): boolean {
  return skriv(utanAvstamning(las(), id));
}

/** Everything that is saved, as the text of a file. */
export function exportera(): string {
  return JSON.stringify(las(), null, 2);
}

/**
 * Replaces everything that is saved with the contents of a file made by `exportera`. Null if
 * the file is not one of ours or could not be stored; otherwise how many plans it held.
 */
export function importera(raw: string): number | null {
  const s = lasSparat(raw);
  if (s === null || !skriv(s)) return null;
  return s.planer.length;
}

export function raderaAllt(): boolean {
  try {
    window.localStorage.removeItem(NYCKEL);
    return true;
  } catch {
    return false;
  }
}
