import {
  inkomstskatt,
  KOMMUNER,
  multiplyDivideOre,
  ore,
  rateFromPercent,
  skattesatserForKommun,
  TJANSTEPENSIONSAVTAL,
  type Avtal,
  type Ore,
  type Rate,
} from "@frihetsplan/rules";
import type {
  Handelse,
  Historikmetod,
  Hushall,
  Konto,
  Pension,
  Person,
  Utgiftsandring,
} from "@frihetsplan/sim";
import { RETURN_ASSUMPTIONS } from "./assumptions";
import { parseKronor } from "./format";

/**
 * A plan as the user typed it. Every field is the text in the input, so a half-finished plan
 * can be kept and saved as it is. `tolka` turns it into what the engine needs. This is the
 * format saved plans are stored in; change it only by adding a new `version`.
 */
export type Pensionstyp = "allman" | "tjanstepension" | "privat";

export interface PensionData {
  readonly id: string;
  readonly typ: Pensionstyp;
  readonly franAlder: string;
  /** Empty for a lifelong pension. */
  readonly tillAlder: string;
  /** Before tax, per month, in today's money. */
  readonly perManad: string;
  readonly avtal: "" | Avtal;
}

export interface PersonData {
  readonly fodelsear: string;
  /** Before tax, per month. */
  readonly lon: string;
  /** Per month while working. */
  readonly sparande: string;
  readonly sparaI: Konto;
  /** The age at which the person stops working. */
  readonly slutaVid: string;
  /**
   * The age from which nothing more is saved although the wage goes on. Empty or absent: the
   * saving goes on as long as the wage. Absent in plans saved before the field existed.
   */
  readonly sparaTill?: string;
  readonly isk: string;
  readonly kf: string;
  readonly afVarde: string;
  readonly afKostnad: string;
  /** For example "isk,kf,af". */
  readonly ordning: string;
  readonly pensioner: readonly PensionData[];
  /**
   * Pensions the person has said they do not have. An empty pension is otherwise "not filled
   * in yet" and gives a notice. Absent in plans saved before the choice existed.
   */
  readonly utanPension?: readonly ("allman" | "tjanstepension")[];
}

/** A one-off amount in one year, as typed: an inheritance, a sale, a large purchase. */
export interface HandelseData {
  readonly id: string;
  /** "in": money the household receives. "ut": money it spends beyond the yearly spending. */
  readonly typ: "in" | "ut";
  readonly ar: string;
  /** After tax, in today's money. */
  readonly belopp: string;
  /** The user's own word for it. Not used in the calculation. */
  readonly namn: string;
}

export const MAX_HANDELSER = 10;

export function tomHandelse(id: string, typ: HandelseData["typ"]): HandelseData {
  return { id, typ, ar: "", belopp: "", namn: "" };
}

/** A lasting change in the yearly spending from one year on, as typed. */
export interface UtgiftsandringData {
  readonly id: string;
  /** "mindre": the spending goes down from that year. "mer": it goes up. */
  readonly typ: "mindre" | "mer";
  readonly ar: string;
  /** Per month, in today's money. */
  readonly belopp: string;
  /** The user's own word for it. Not used in the calculation. */
  readonly namn: string;
}

export const MAX_UTGIFTSANDRINGAR = 6;

export function tomUtgiftsandring(id: string, typ: UtgiftsandringData["typ"]): UtgiftsandringData {
  return { id, typ, ar: "", belopp: "", namn: "" };
}

export interface PlanData {
  readonly version: 1;
  readonly personer: readonly PersonData[];
  /** Skatteverket's four-digit code for the kommun. */
  readonly kommun: string;
  /** What the household spends per month, after tax. */
  readonly utgifter: string;
  /** The plan runs until the youngest person reaches this age. */
  readonly horisont: string;
  /** Yearly fee on the savings, percent. */
  readonly avgift: string;
  /** Three yearly real returns, percent: careful, middle, high. */
  readonly avkastning: readonly [string, string, string];
  /** A fall in the markets, percent, the year the first person stops. Empty for none. */
  readonly borsfall: string;
  /** Share of the savings in stocks, percent, for the runs through history. Empty for none. */
  readonly aktieandel: string;
  /** Yearly real return on the rest of the savings in those runs, percent. */
  readonly ovrigAvkastning: string;
  /** How the runs through history are put together. Absent means "historisk". */
  readonly historikmetod?: Historikmetod;
  /** One-off amounts. Absent in plans saved before they existed. */
  readonly handelser?: readonly HandelseData[];
  /** Lasting changes in the spending: a mortgage paid off, children who move out. */
  readonly utgiftsandringar?: readonly UtgiftsandringData[];
}

export const HORISONTER = [85, 90, 95, 100] as const;
export const ORDNINGAR = [
  "isk,kf,af",
  "isk,af,kf",
  "kf,isk,af",
  "kf,af,isk",
  "af,isk,kf",
  "af,kf,isk",
] as const;
export const SENASTE_SLUTALDER = 75;
export const MAX_PENSIONER = 8;
const MONTHS = 12;

export function tomPension(id: string, typ: Pensionstyp): PensionData {
  return { id, typ, franAlder: "", tillAlder: "", perManad: "", avtal: "" };
}

export function tomPerson(): PersonData {
  return {
    fodelsear: "",
    lon: "",
    sparande: "",
    sparaI: "isk",
    slutaVid: "",
    isk: "",
    kf: "",
    afVarde: "",
    afKostnad: "",
    ordning: ORDNINGAR[0],
    pensioner: [tomPension("p1", "allman"), tomPension("p2", "tjanstepension")],
  };
}

export function tomPlan(): PlanData {
  const [a, b, c] = RETURN_ASSUMPTIONS.map((x) => x.percent);
  return {
    version: 1,
    personer: [tomPerson()],
    kommun: "",
    utgifter: "",
    horisont: "95",
    avgift: "0",
    avkastning: [a ?? "", b ?? "", c ?? ""],
    borsfall: "",
    aktieandel: "",
    ovrigAvkastning: "0",
  };
}

/** Whether `kod` is a kommun in the rules of `regelAr`. Only the table's own entries count. */
export function kandKommun(regelAr: number, kod: string): boolean {
  const tabell = KOMMUNER[regelAr];
  return tabell !== undefined && Object.hasOwn(tabell, kod);
}

export function parseAlder(text: string): number | undefined {
  return /^\d{2,3}$/.test(text.trim()) ? Number(text.trim()) : undefined;
}

/** "3", "3,5" or "-1.25" as a percentage. */
export function parseProcent(text: string): Rate | undefined {
  const cleaned = text.trim().replace(",", ".").replace("−", "-");
  if (!/^-?\d{1,2}(\.\d{1,2})?$/.test(cleaned)) return undefined;
  return rateFromPercent(cleaned.replace(/^(-?)0+(?=\d)/, "$1"));
}

/** A whole percentage from 0 to 100. */
function parseHelProcent(text: string): Rate | undefined {
  const cleaned = text.trim();
  if (!/^\d{1,3}$/.test(cleaned) || Number(cleaned) > 100) return undefined;
  return rateFromPercent(String(Number(cleaned)));
}

function perAr(perManad: Ore): Ore {
  return multiplyDivideOre(perManad, MONTHS, 1, "floor");
}

/** Empty text is zero; anything else must be a whole amount in kronor. */
function kronorEllerNoll(text: string): Ore | undefined {
  return text.trim() === "" ? ore(0) : parseKronor(text);
}

export interface TolkadPlan {
  readonly hushall: Omit<Hushall, "realAvkastning" | "borsfall">;
  readonly avkastning: readonly [Rate, Rate, Rate];
  /** The fall in the markets, if one was typed, and the year it happens. */
  readonly borsfall: { readonly ar: number; readonly andel: Rate } | null;
  /** The mix for the runs through history, if a share in stocks was typed. */
  readonly historik: {
    readonly aktieandel: Rate;
    readonly ovrigRealAvkastning: Rate;
    readonly metod: Historikmetod;
  } | null;
}

export type Tolkning =
  | { readonly ok: true; readonly plan: TolkadPlan }
  /** What still has to be filled in or corrected, in Swedish, in the order of the form. */
  | { readonly ok: false; readonly saknas: readonly string[] };

function isKonto(value: string): value is Konto {
  return value === "isk" || value === "kf" || value === "af";
}

/**
 * `startAr` is the first projected year; it is the rule year unless the same plan is to be
 * calculated with an older year's rules for comparison.
 */
export function tolka(data: PlanData, regelAr: number, startAr: number = regelAr): Tolkning {
  // A code the rules do not know (from a link or an old plan) is a kommun not yet chosen.
  const kommun = kandKommun(regelAr, data.kommun) ? data.kommun : "";
  const saknas: string[] = [];
  const flera = data.personer.length > 1;
  const personer: Person[] = [];

  data.personer.forEach((p, index) => {
    const vem = flera ? ` (person ${String(index + 1)})` : "";
    const fodelsear = /^\d{4}$/.test(p.fodelsear.trim()) ? Number(p.fodelsear.trim()) : undefined;
    const alderNu = fodelsear === undefined ? undefined : startAr - fodelsear;
    if (alderNu === undefined || alderNu < 18 || alderNu > 100) saknas.push(`födelseår${vem}`);
    const lon = kronorEllerNoll(p.lon);
    if (lon === undefined) saknas.push(`lön${vem}`);
    const sparande = kronorEllerNoll(p.sparande);
    if (sparande === undefined) saknas.push(`sparande${vem}`);
    const slutaVid = parseAlder(p.slutaVid);
    if (slutaVid === undefined || slutaVid > SENASTE_SLUTALDER) {
      saknas.push(`ålder att sluta arbeta${vem}`);
    }
    const sparaTillText = (p.sparaTill ?? "").trim();
    const sparaTill = sparaTillText === "" ? undefined : parseAlder(sparaTillText);
    if (
      sparaTillText !== "" &&
      (sparaTill === undefined || sparaTill < 18 || sparaTill > SENASTE_SLUTALDER)
    ) {
      saknas.push(`ålder att sluta spara${vem}`);
    }
    // An age already reached means nothing is saved: the same as a saving of zero, and passed
    // on as that, so that everything that reads the plan's saving reads what is saved.
    const sparandetSlut =
      sparaTill !== undefined && alderNu !== undefined && sparaTill >= 18 && sparaTill <= alderNu;
    const isk = kronorEllerNoll(p.isk);
    const kf = kronorEllerNoll(p.kf);
    const afVarde = kronorEllerNoll(p.afVarde);
    // Without a typed cost the holdings are taken to have cost what they are worth: no gain.
    const afKostnad = p.afKostnad.trim() === "" ? afVarde : parseKronor(p.afKostnad);
    if (isk === undefined || kf === undefined || afVarde === undefined || afKostnad === undefined) {
      saknas.push(`sparat kapital${vem}`);
    }
    const ordning = p.ordning.split(",").filter(isKonto);
    const pensioner: Pension[] = [];
    for (const pension of p.pensioner) {
      // A pension without an amount is not in the plan yet.
      if (pension.perManad.trim() === "") continue;
      const belopp = parseKronor(pension.perManad);
      const fran = parseAlder(pension.franAlder);
      const till = pension.tillAlder.trim() === "" ? null : parseAlder(pension.tillAlder);
      if (belopp === undefined || fran === undefined || till === undefined) {
        saknas.push(`pension${vem}`);
        continue;
      }
      pensioner.push({
        namn: pension.typ,
        franAlder: fran,
        beloppPerAr: perAr(belopp),
        ...(till !== null && till > fran ? { tillAlder: till } : {}),
      });
    }
    if (
      fodelsear === undefined ||
      lon === undefined ||
      sparande === undefined ||
      slutaVid === undefined ||
      isk === undefined ||
      kf === undefined ||
      afVarde === undefined ||
      afKostnad === undefined
    ) {
      return;
    }
    // Saving more than the wage leaves after tax would create money out of nothing.
    if (perAr(sparande) > 0 && kommun !== "") {
      const satser = skattesatserForKommun(regelAr, kommun);
      const efterSkatt = inkomstskatt(regelAr, {
        fodelsear,
        arbetsinkomst: perAr(lon),
        pensionsinkomst: ore(0),
        kommunalSkattesats: satser.kommunalSkattesats,
        begravningsavgiftssats: satser.begravningsavgiftssats,
      }).result.efterSkatt;
      if (perAr(sparande) > efterSkatt) {
        saknas.push(`sparande${vem}: det är större än lönen efter skatt`);
        return;
      }
    }
    personer.push({
      fodelsear,
      slutaJobbaAlder: slutaVid,
      lonPerAr: perAr(lon),
      sparandePerAr: sparandetSlut ? ore(0) : perAr(sparande),
      // Passed on also when it is at or after the age to stop working: the searches for
      // another year to stop move that age, and the saving must still stop at this one.
      ...(sparaTill !== undefined && !sparandetSlut ? { sparaTillAlder: sparaTill } : {}),
      sparaI: p.sparaI,
      isk,
      kf,
      af: { varde: afVarde, omkostnadsbelopp: afVarde === 0 ? ore(0) : afKostnad },
      uttagsordning: ordning.length === 3 ? ordning : ["isk", "kf", "af"],
      pensioner,
    });
  });

  const utgifter = data.utgifter.trim() === "" ? undefined : parseKronor(data.utgifter);
  if (utgifter === undefined) saknas.push("utgifter");
  if (kommun === "") saknas.push("kommun");
  const avgift = parseProcent(data.avgift);
  if (avgift === undefined || avgift.numerator < 0n) saknas.push("avgift");
  const [r1, r2, r3] = data.avkastning.map(parseProcent);
  if (r1 === undefined || r2 === undefined || r3 === undefined) saknas.push("avkastning");
  const horisont = parseAlder(data.horisont);
  if (horisont === undefined || !(HORISONTER as readonly number[]).includes(horisont)) {
    saknas.push("hur länge pengarna ska räcka");
  }
  const fall = data.borsfall.trim() === "" ? null : parseProcent(data.borsfall);
  // Two digits at most, so a fall is always below 100 %.
  if (fall === undefined || (fall !== null && fall.numerator < 0n)) {
    saknas.push("börsfall");
  }
  const aktieandel = data.aktieandel.trim() === "" ? null : parseHelProcent(data.aktieandel);
  const ovrig = parseProcent(data.ovrigAvkastning);
  // A row with nothing typed is not an answer yet and is left out.
  const ifyllda = (data.handelser ?? []).filter(
    (x) => x.ar.trim() !== "" || x.belopp.trim() !== "",
  );
  const lasta = ifyllda.map((x) => ({
    typ: x.typ,
    ar: /^\d{4}$/.test(x.ar.trim()) ? Number(x.ar.trim()) : undefined,
    belopp: x.belopp.trim() === "" ? undefined : parseKronor(x.belopp),
  }));
  if (lasta.some((x) => x.ar === undefined || x.belopp === undefined)) {
    saknas.push("år och belopp för varje engångsbelopp");
  }
  const andringar = (data.utgiftsandringar ?? [])
    .filter((x) => x.ar.trim() !== "" || x.belopp.trim() !== "")
    .map((x) => ({
      typ: x.typ,
      ar: /^\d{4}$/.test(x.ar.trim()) ? Number(x.ar.trim()) : undefined,
      belopp: x.belopp.trim() === "" ? undefined : parseKronor(x.belopp),
    }));
  if (andringar.some((x) => x.ar === undefined || x.belopp === undefined)) {
    saknas.push("år och belopp för varje ändring av utgifterna");
  }
  if (aktieandel === undefined) saknas.push("andel aktier");
  if (ovrig === undefined) saknas.push("avkastning på det som inte är aktier");

  if (
    saknas.length > 0 ||
    personer.length !== data.personer.length ||
    utgifter === undefined ||
    avgift === undefined ||
    r1 === undefined ||
    r2 === undefined ||
    r3 === undefined ||
    horisont === undefined ||
    fall === undefined ||
    aktieandel === undefined ||
    ovrig === undefined
  ) {
    return { ok: false, saknas };
  }

  const yngst = Math.max(...personer.map((p) => p.fodelsear));
  const tillAr = yngst + horisont;
  if (tillAr < startAr) return { ok: false, saknas: ["hur länge pengarna ska räcka"] };
  // A year that has passed is left out: what happened then is in the accounts already.
  const handelser: Handelse[] = [];
  for (const x of lasta) {
    if (x.ar === undefined || x.belopp === undefined || x.ar < startAr) continue;
    if (x.ar > tillAr) {
      return {
        ok: false,
        saknas: [`engångsbelopp: året ${String(x.ar)} ligger efter planens slut`],
      };
    }
    handelser.push({ ar: x.ar, typ: x.typ, belopp: x.belopp });
  }
  // A change counts from its year, or from the plan's first year when it has started already:
  // the plan is read again each new year, and a change that has begun must not fall away.
  const utgiftsandringar: Utgiftsandring[] = [];
  for (const x of [...andringar].sort((a, b) => (a.ar ?? 0) - (b.ar ?? 0))) {
    if (x.ar === undefined || x.belopp === undefined || x.belopp === 0) continue;
    if (x.ar > tillAr) {
      return {
        ok: false,
        saknas: [`ändring av utgifterna: året ${String(x.ar)} ligger efter planens slut`],
      };
    }
    utgiftsandringar.push({
      franAr: Math.max(x.ar, startAr),
      typ: x.typ,
      beloppPerAr: perAr(x.belopp),
    });
  }
  // The spending cannot go below zero at any point: a larger decrease is a typing mistake.
  // Changes from the same year count together, as in the projection.
  const nettoPerAr = new Map<number, number>();
  for (const x of utgiftsandringar) {
    const netto = x.typ === "mer" ? x.beloppPerAr : 0 - x.beloppPerAr;
    nettoPerAr.set(x.franAr, (nettoPerAr.get(x.franAr) ?? 0) + netto);
  }
  let lopande: number = perAr(utgifter);
  for (const [, netto] of [...nettoPerAr.entries()].sort(([a], [b]) => a - b)) {
    lopande += netto;
    if (lopande < 0) {
      return {
        ok: false,
        saknas: ["ändring av utgifterna: minskningen är större än utgifterna det året"],
      };
    }
  }
  const satser = skattesatserForKommun(regelAr, kommun);
  const forstaSlut = Math.max(
    startAr,
    Math.min(...personer.map((p) => p.fodelsear + p.slutaJobbaAlder)),
  );
  return {
    ok: true,
    plan: {
      hushall: {
        startAr,
        regelAr,
        tillAr,
        personer,
        utgifterPerAr: perAr(utgifter),
        avgift,
        ...(handelser.length > 0 ? { handelser } : {}),
        ...(utgiftsandringar.length > 0 ? { utgiftsandringar } : {}),
        kommunalSkattesats: satser.kommunalSkattesats,
        begravningsavgiftssats: satser.begravningsavgiftssats,
      },
      avkastning: [r1, r2, r3],
      borsfall: fall !== null && fall.numerator > 0n ? { ar: forstaSlut, andel: fall } : null,
      historik:
        aktieandel === null
          ? null
          : { aktieandel, ovrigRealAvkastning: ovrig, metod: data.historikmetod ?? "historisk" },
    },
  };
}

/**
 * What a calculation leaves out because a field was left empty. An explicit 0 is an answer and
 * gives no notice; an empty field is "not filled in yet". Each notice names the field to go to.
 */
export interface Utelamnat {
  readonly text: string;
  /** The id of the input to focus. */
  readonly falt: string;
  /** What "I have none" would record: whose, and which thing. */
  readonly ingen: { readonly person: number; readonly sak: Sak };
}

export type Sak = "lon" | "sparande" | "kapital" | "allman" | "tjanstepension";

/** Whether anyone in the plan has given an age at which their saving stops. */
export function harSparstopp(data: PlanData): boolean {
  return data.personer.some((p) => (p.sparaTill ?? "").trim() !== "");
}

/** Shown where a level of spending is tried or read out in a plan whose spending changes. */
export const UTGIFTSANDRING_NOT =
  "Beloppen gäller utgifterna som de är i början. De ändringar av utgifterna som står i planen räknas med ovanpå, från sina år.";

/** Shown wherever a saving is changed or asked for in a plan with such an age. */
export const SPARSTOPP_NOT =
  "Sparandet, också det som läggs till eller tas bort här, räknas till den ålder då det upphör i planen.";

/** The plan with "I have none" recorded for one thing: an explicit zero, or a marked pension. */
export function utan(data: PlanData, person: number, sak: Sak): PlanData {
  return {
    ...data,
    personer: data.personer.map((p, i) => {
      if (i !== person) return p;
      if (sak === "lon") return { ...p, lon: "0" };
      if (sak === "sparande") return { ...p, sparande: "0" };
      if (sak === "kapital") return { ...p, isk: "0" };
      return { ...p, utanPension: [...new Set([...(p.utanPension ?? []), sak])] };
    }),
  };
}

export function utelamnat(data: PlanData): Utelamnat[] {
  const flera = data.personer.length > 1;
  const out: Utelamnat[] = [];
  data.personer.forEach((p, i) => {
    const id = `plan-p${String(i + 1)}`;
    const vem = flera ? ` för person ${String(i + 1)}` : "";
    const tom = (text: string) => text.trim() === "";
    if (tom(p.lon)) {
      out.push({
        text: `Ingen lön är ifylld${vem}. Den räknas som 0 kr.`,
        falt: `${id}-lon`,
        ingen: { person: i, sak: "lon" },
      });
    }
    if (tom(p.sparande) && (parseKronor(p.lon) ?? 0) > 0) {
      out.push({
        text: `Inget månadssparande är ifyllt${vem}. Det räknas som 0 kr.`,
        falt: `${id}-spar`,
        ingen: { person: i, sak: "sparande" },
      });
    }
    if (tom(p.isk) && tom(p.kf) && tom(p.afVarde)) {
      out.push({
        text: `Inget sparat kapital är ifyllt${vem}.`,
        falt: `${id}-isk`,
        ingen: { person: i, sak: "kapital" },
      });
    }
    for (const typ of ["allman", "tjanstepension"] as const) {
      const rader = p.pensioner.filter((x) => x.typ === typ);
      if (rader.every((x) => tom(x.perManad)) && !(p.utanPension ?? []).includes(typ)) {
        const namn = typ === "allman" ? "allmän pension" : "tjänstepension";
        out.push({
          text: `Ingen ${namn} är ifylld${vem}. Den ingår därför inte i resultatet.`,
          falt: `${id}-${rader[0]?.id ?? "p1"}-belopp`,
          ingen: { person: i, sak: typ },
        });
      }
    }
  });
  return out;
}

const MAX_TEXT = 24;

function text(value: unknown): string | null {
  return typeof value === "string" && value.length <= MAX_TEXT ? value : null;
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function lasPension(value: unknown): PensionData | null {
  const v = record(value);
  if (v === null) return null;
  const id = text(v["id"]);
  const typ = v["typ"];
  const franAlder = text(v["franAlder"]);
  const tillAlder = text(v["tillAlder"]);
  const perManad = text(v["perManad"]);
  const avtal = text(v["avtal"]);
  if (
    id === null ||
    franAlder === null ||
    tillAlder === null ||
    perManad === null ||
    avtal === null ||
    (typ !== "allman" && typ !== "tjanstepension" && typ !== "privat") ||
    (avtal !== "" && !Object.hasOwn(TJANSTEPENSIONSAVTAL, avtal))
  ) {
    return null;
  }
  return { id, typ, franAlder, tillAlder, perManad, avtal: avtal as "" | Avtal };
}

function lasPerson(value: unknown): PersonData | null {
  const v = record(value);
  if (v === null) return null;
  const keys = ["fodelsear", "lon", "sparande", "slutaVid", "isk", "kf", "afVarde", "afKostnad"];
  const texts = keys.map((k) => text(v[k]));
  const [fodelsear, lon, sparande, slutaVid, isk, kf, afVarde, afKostnad] = texts;
  const sparaI = v["sparaI"];
  const ordning = v["ordning"];
  const pensioner = Array.isArray(v["pensioner"]) ? v["pensioner"].map(lasPension) : null;
  if (
    fodelsear == null ||
    lon == null ||
    sparande == null ||
    slutaVid == null ||
    isk == null ||
    kf == null ||
    afVarde == null ||
    afKostnad == null ||
    typeof sparaI !== "string" ||
    !isKonto(sparaI) ||
    typeof ordning !== "string" ||
    !(ORDNINGAR as readonly string[]).includes(ordning) ||
    pensioner === null ||
    pensioner.length > MAX_PENSIONER ||
    new Set(pensioner.map((p) => p?.id)).size !== pensioner.length
  ) {
    return null;
  }
  const hela = pensioner.filter((p): p is PensionData => p !== null);
  if (hela.length !== pensioner.length) return null;
  const utanPension = Array.isArray(v["utanPension"])
    ? v["utanPension"].filter((x) => x === "allman" || x === "tjanstepension")
    : [];
  return {
    ...(utanPension.length > 0 ? { utanPension: [...new Set(utanPension)] } : {}),
    ...(typeof v["sparaTill"] === "string" && v["sparaTill"].trim() !== ""
      ? { sparaTill: v["sparaTill"].slice(0, 3) }
      : {}),
    fodelsear,
    lon,
    sparande,
    sparaI,
    slutaVid,
    isk,
    kf,
    afVarde,
    afKostnad,
    ordning,
    pensioner: hela,
  };
}

/** Reads a plan from storage. Anything that is not exactly a version 1 plan gives null. */
export function lasPlan(value: unknown): PlanData | null {
  const v = record(value);
  if (v?.["version"] !== 1) return null;
  const personer = Array.isArray(v["personer"]) ? v["personer"].map(lasPerson) : null;
  const kommun = text(v["kommun"]);
  const utgifter = text(v["utgifter"]);
  const horisont = text(v["horisont"]);
  const avgift = text(v["avgift"]);
  const borsfall = text(v["borsfall"]);
  const aktieandel = text(v["aktieandel"]);
  const ovrigAvkastning = text(v["ovrigAvkastning"]);
  const avkastning = Array.isArray(v["avkastning"]) ? v["avkastning"].map(text) : null;
  if (
    personer === null ||
    personer.length < 1 ||
    personer.length > 2 ||
    kommun === null ||
    utgifter === null ||
    horisont === null ||
    !HORISONTER.some((h) => String(h) === horisont.trim()) ||
    avgift === null ||
    borsfall === null ||
    aktieandel === null ||
    ovrigAvkastning === null ||
    avkastning?.length !== 3
  ) {
    return null;
  }
  const handelser =
    v["handelser"] === undefined
      ? []
      : Array.isArray(v["handelser"])
        ? v["handelser"].map(lasHandelse)
        : null;
  if (handelser === null || handelser.length > MAX_HANDELSER || handelser.includes(null)) {
    return null;
  }
  const andringar =
    v["utgiftsandringar"] === undefined
      ? []
      : Array.isArray(v["utgiftsandringar"])
        ? v["utgiftsandringar"].map(lasUtgiftsandring)
        : null;
  if (
    andringar === null ||
    andringar.length > MAX_UTGIFTSANDRINGAR ||
    andringar.includes(null) ||
    new Set(andringar.map((x) => x?.id)).size !== andringar.length
  ) {
    return null;
  }
  const hela = personer.filter((p): p is PersonData => p !== null);
  const metod = v["historikmetod"];
  const [a, b, c] = avkastning;
  if (hela.length !== personer.length || a == null || b == null || c == null) return null;
  return {
    version: 1,
    personer: hela,
    // A code no rules year knows is a kommun not yet chosen.
    kommun: Object.values(KOMMUNER).some((tabell) => Object.hasOwn(tabell, kommun)) ? kommun : "",
    utgifter,
    horisont,
    avgift,
    avkastning: [a, b, c],
    borsfall,
    aktieandel,
    ovrigAvkastning,
    ...(handelser.length > 0
      ? { handelser: handelser.filter((x): x is HandelseData => x !== null) }
      : {}),
    ...(andringar.length > 0
      ? { utgiftsandringar: andringar.filter((x): x is UtgiftsandringData => x !== null) }
      : {}),
    ...(metod === "cirkular" || metod === "block" ? { historikmetod: metod } : {}),
  };
}

function lasUtgiftsandring(value: unknown): UtgiftsandringData | null {
  const v = record(value);
  const id = text(v?.["id"]);
  const typ = v?.["typ"];
  const ar = text(v?.["ar"]);
  const belopp = text(v?.["belopp"]);
  const namn = text(v?.["namn"]);
  if (id === null || ar === null || belopp === null || namn === null) return null;
  if (typ !== "mindre" && typ !== "mer") return null;
  return { id, typ, ar, belopp, namn: namn.slice(0, 60) };
}

function lasHandelse(value: unknown): HandelseData | null {
  const v = record(value);
  const id = text(v?.["id"]);
  const typ = v?.["typ"];
  const ar = text(v?.["ar"]);
  const belopp = text(v?.["belopp"]);
  const namn = text(v?.["namn"]);
  if (id === null || ar === null || belopp === null || namn === null) return null;
  if (typ !== "in" && typ !== "ut") return null;
  return { id, typ, ar, belopp, namn: namn.slice(0, 60) };
}
