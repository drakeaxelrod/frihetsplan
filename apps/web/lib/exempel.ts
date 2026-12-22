import {
  inkomstskatt,
  iskSkatt,
  kommuner,
  oreFromSek,
  skattesatserForKommun,
} from "@frihetsplan/rules";
import { projiceraHushall, tidigasteSlutaJobbaAr, type Hushall } from "@frihetsplan/sim";
import { RETURN_ASSUMPTIONS } from "./assumptions";
import { hushallChartRow, type ChartRow } from "./chart-rows";
import { parseProcent, tomPerson, tomPlan, type PlanData } from "./plan";
import { sparkravForAr, sparutrymme } from "./malbild";
import {
  hushallMedAvstamning,
  lage,
  planbana,
  tidigastMedAvstamning,
  type Avstamning,
} from "./uppfoljning";
import { DEFAULT_YEAR } from "./years";

/**
 * An invented person for the example on the front page. Every figure shown there is calculated
 * from this by the engine when the site is built, with the rules of the newest year.
 */
const PERSON = {
  fodelsear: DEFAULT_YEAR - 45,
  slutaJobbaAlder: 62,
  lonPerManad: "48000",
  sparandePerManad: "7000",
  isk: "1400000",
  utgifterPerManad: "27000",
  allman: { franAlder: 66, perManad: "19500" },
  tjanstepension: { franAlder: 62, tillAlder: 72, perManad: "13000" },
  tillAlder: 95,
};
const KOMMUN = "STOCKHOLM";
const MONTHS = 12n;

const perAr = (sek: string) => oreFromSek(String(BigInt(sek) * MONTHS));

export interface Exempel {
  readonly alderNu: number;
  readonly slutaVid: number;
  readonly tillAlder: number;
  readonly haller: boolean;
  /** The age at which the money runs out, when it does. */
  readonly slutVid: number | null;
  /** The earliest age to stop with the middle assumption, if any. */
  readonly tidigast: number | null;
  readonly rows: readonly ChartRow[];
  readonly avkastning: string;
  /** The first year, in öre: wage before tax, tax and fees, and what is left. */
  readonly forstaAr: { readonly lon: number; readonly skatt: number; readonly efterSkatt: number };
  /** Savings the year the person stops working, in öre. */
  readonly sparatVidSlut: number;
}

/** What a visitor can change in the example on the front page, and between which values. */
export interface Exempelval {
  readonly slutaVid: number;
  /** Wage before tax, kronor per month. */
  readonly lon: number;
  /** Kronor per month. */
  readonly sparande: number;
  /** Kronor per month, after tax. */
  readonly utgifter: number;
}

export const EXEMPELVAL: Exempelval = {
  slutaVid: PERSON.slutaJobbaAlder,
  lon: Number(PERSON.lonPerManad),
  sparande: Number(PERSON.sparandePerManad),
  utgifter: Number(PERSON.utgifterPerManad),
};

export const EXEMPELGRANSER = {
  slutaVid: { min: 55, max: 70, steg: 1 },
  lon: { min: 20_000, max: 150_000, steg: 1000 },
  // The top of the saving follows the wage: see `exempelMaxSparande`.
  sparande: { min: 0, max: 100_000, steg: 500 },
  utgifter: { min: 15_000, max: 45_000, steg: 500 },
} as const;

/**
 * The most the example person can save per month with a given wage: the wage after tax,
 * rounded down to the slider's step. Saving more than that would be money from nowhere.
 */
export function exempelMaxSparande(lon: number): number {
  const regelAr = DEFAULT_YEAR;
  const kod = kommuner(regelAr).find((k) => k.namn === KOMMUN)?.kod ?? kommuner(regelAr)[0]?.kod;
  if (kod === undefined) return 0;
  const satser = skattesatserForKommun(regelAr, kod);
  const efterSkatt = inkomstskatt(regelAr, {
    fodelsear: PERSON.fodelsear,
    arbetsinkomst: perAr(String(Math.round(lon))),
    pensionsinkomst: oreFromSek("0"),
    kommunalSkattesats: satser.kommunalSkattesats,
    begravningsavgiftssats: satser.begravningsavgiftssats,
  }).result.efterSkatt;
  const steg = EXEMPELGRANSER.sparande.steg;
  return Math.min(EXEMPELGRANSER.sparande.max, Math.floor(efterSkatt / 100 / 12 / steg) * steg);
}

export function exempel(val: Exempelval = EXEMPELVAL): Exempel {
  const regelAr = DEFAULT_YEAR;
  const kod = kommuner(regelAr).find((k) => k.namn === KOMMUN)?.kod ?? kommuner(regelAr)[0]?.kod;
  if (kod === undefined) throw new Error("No kommun for the example");
  const satser = skattesatserForKommun(regelAr, kod);
  const mellan = RETURN_ASSUMPTIONS[1]?.percent ?? "";
  const realAvkastning = parseProcent(mellan);
  if (realAvkastning === undefined) throw new Error("No middle return assumption");
  const hushall: Hushall = {
    startAr: regelAr,
    regelAr,
    tillAr: PERSON.fodelsear + PERSON.tillAlder,
    personer: [
      {
        fodelsear: PERSON.fodelsear,
        slutaJobbaAlder: val.slutaVid,
        lonPerAr: perAr(String(Math.round(val.lon))),
        sparandePerAr: perAr(String(Math.round(val.sparande))),
        isk: oreFromSek(PERSON.isk),
        pensioner: [
          {
            namn: "allman",
            franAlder: PERSON.allman.franAlder,
            beloppPerAr: perAr(PERSON.allman.perManad),
          },
          {
            namn: "tjanstepension",
            franAlder: PERSON.tjanstepension.franAlder,
            tillAlder: PERSON.tjanstepension.tillAlder,
            beloppPerAr: perAr(PERSON.tjanstepension.perManad),
          },
        ],
      },
    ],
    utgifterPerAr: perAr(String(Math.round(val.utgifter))),
    realAvkastning,
    kommunalSkattesats: satser.kommunalSkattesats,
    begravningsavgiftssats: satser.begravningsavgiftssats,
  };
  const { result } = projiceraHushall(hushall);
  const tidigastAr = tidigasteSlutaJobbaAr(hushall, regelAr, PERSON.fodelsear + 70);
  return {
    alderNu: regelAr - PERSON.fodelsear,
    slutaVid: val.slutaVid,
    tillAlder: PERSON.tillAlder,
    haller: result.haller,
    slutVid:
      result.forstaUnderskottAr === null ? null : result.forstaUnderskottAr - PERSON.fodelsear,
    tidigast: tidigastAr === null ? null : tidigastAr - PERSON.fodelsear,
    rows: result.ar.map(hushallChartRow),
    avkastning: mellan,
    forstaAr: {
      lon: result.ar[0]?.personer[0]?.lon ?? 0,
      skatt: result.ar[0]?.personer[0]?.skatt ?? 0,
      efterSkatt: result.ar[0]?.personer[0]?.inkomstEfterSkatt ?? 0,
    },
    sparatVidSlut:
      result.ar.find((y) => y.ar === PERSON.fodelsear + val.slutaVid - 1)?.tillgangarVidAretsSlut ??
      0,
  };
}

/** A real ISK calculation for the "show the working" example on the front page. */
export function exempelIsk() {
  const varde = oreFromSek("500000");
  return {
    varde,
    regelAr: DEFAULT_YEAR,
    ...iskSkatt(DEFAULT_YEAR, {
      konton: [{ kvartalsvarden: [varde, varde, varde, varde], insattningar: oreFromSek("0") }],
      kfUnderlag: oreFromSek("0"),
    }),
  };
}

/** The same invented person as a plan in the saved format, for the example of following a plan. */
export const EXEMPELPLAN: PlanData = {
  ...tomPlan(),
  utgifter: PERSON.utgifterPerManad,
  personer: [
    {
      ...tomPerson(),
      fodelsear: String(PERSON.fodelsear),
      lon: PERSON.lonPerManad,
      sparande: PERSON.sparandePerManad,
      slutaVid: String(PERSON.slutaJobbaAlder),
      // A quarter of the savings is funds on an ordinary account, bought for less than they
      // are worth, so that the example has an order of accounts to show.
      isk: String((Number(PERSON.isk) * 3) / 4),
      afVarde: String(Number(PERSON.isk) / 4),
      afKostnad: String(Number(PERSON.isk) / 8),
      pensioner: [
        {
          id: "p1",
          typ: "allman",
          franAlder: String(PERSON.allman.franAlder),
          tillAlder: "",
          perManad: PERSON.allman.perManad,
          avtal: "",
        },
        {
          id: "p2",
          typ: "tjanstepension",
          franAlder: String(PERSON.tjanstepension.franAlder),
          tillAlder: String(PERSON.tjanstepension.tillAlder),
          perManad: PERSON.tjanstepension.perManad,
          avtal: "",
        },
      ],
    },
  ],
};

/** The example plan with its kommun filled in (needs the rules data, so not a constant). */
export function exempelplan(): PlanData {
  const lista = kommuner(DEFAULT_YEAR);
  return {
    ...EXEMPELPLAN,
    kommun: lista.find((k) => k.namn === KOMMUN)?.kod ?? lista[0]?.kod ?? "",
  };
}

/**
 * Invented check-ins for the example: every third month for two years from the day the
 * example plan was "saved", a little above and below the plan's course.
 */
export const EXEMPEL_PLANDATUM = "2025-01-01";
export const EXEMPEL_AVSTAMNINGAR: readonly Avstamning[] = [
  ["2025-03-31", 1_452_000, 21_000],
  ["2025-06-30", 1_431_000, 21_000],
  ["2025-09-30", 1_512_000, 21_000],
  ["2025-12-31", 1_561_000, 21_000],
  ["2026-03-31", 1_548_000, 21_000],
  ["2026-06-30", 1_634_000, 21_000],
  ["2026-09-30", 1_702_000, 24_000],
  ["2026-12-15", 1_779_000, 24_000],
].map(([datum, summa, insatt]) => ({
  id: String(datum),
  datum: String(datum),
  // The same split as in the example plan: three quarters in an ISK, the rest in funds.
  isk: (Number(summa) * 3) / 4,
  kf: 0,
  af: Number(summa) / 4,
  ovrigt: 0,
  insatt: Number(insatt),
  anteckning: null,
  prognos_ar: null,
  prognos_regelar: null,
}));

/** The example of following a plan, calculated for the front page. */
export function exempelUppfoljning() {
  const plan = exempelplan();
  const bana = planbana(plan, DEFAULT_YEAR, Number(EXEMPEL_PLANDATUM.slice(0, 4)));
  if (bana === null) throw new Error("The example plan is not complete");
  const senaste = EXEMPEL_AVSTAMNINGAR.at(-1);
  const nyttAr = senaste ? tidigastMedAvstamning(plan, DEFAULT_YEAR, senaste) : null;
  const hushall = hushallMedAvstamning(plan, DEFAULT_YEAR, senaste ?? null);
  const l = lage(bana, EXEMPEL_PLANDATUM, EXEMPEL_AVSTAMNINGAR);
  return {
    bana,
    datum: EXEMPEL_PLANDATUM,
    avstamningar: EXEMPEL_AVSTAMNINGAR,
    nu: l?.nu ?? 0,
    skillnad: l?.skillnad ?? 0,
    planAr: bana.tidigasteAr,
    nyttAr,
    // Room in the monthly saving with the middle assumption, kronor: for the pricing section.
    marginal:
      hushall === null
        ? null
        : (() => {
            const u = sparutrymme(hushall);
            return u.krav === null ? null : u.nu - u.krav;
          })(),
    // What stopping one and two years earlier than that would take in extra saving.
    tidigare:
      nyttAr === null || hushall === null
        ? []
        : [0, 1, 2].map((n) => ({
            ar: nyttAr - n,
            krav: sparkravForAr(hushall, nyttAr - n),
          })),
  };
}
