/**
 * Compare the rules engine with Skatteverket's own calculator "Räkna ut din skatt" for a set of
 * invented personas. The calculator's web app posts to an open endpoint and gets every line of
 * the computation back; this sends the same kind of request and compares line by line.
 *
 * Nothing personal is sent: the personas are made up. The calculator covers the current income
 * year and some years back, not future years.
 *
 * Run: pnpm --filter check-rules jamfor-skatteverket
 */
import {
  inkomstskatt,
  iskSkatt,
  kapitalbeskattning,
  kfKapitalunderlag,
  ore,
  rateFromPercent,
  skattefriGrundnivaAvdrag,
  type Ore,
} from "@frihetsplan/rules";

const ENDPOINT =
  "https://www7.skatteverket.se/portal-wapi/open/skatteberakning/fysisk/v1/public/api/rakna-ut-skatt";

export interface Persona {
  readonly namn: string;
  readonly inkomstar: number;
  readonly fodelsear: number;
  /** Kronor per year. */
  readonly lon: number;
  readonly pension: number;
  /** Percent, as printed: kommun plus region, begravningsavgift, kyrkoavgift. */
  readonly kommunalskatt: string;
  readonly begravningsavgift: string;
  readonly kyrkoavgift?: string;
  /** Value held all year in an ISK and in a Swedish kapitalförsäkring, kronor. */
  readonly isk?: number;
  readonly kf?: number;
  /** Gains and losses on market-listed shares and funds during the year, kronor. */
  readonly vinst?: number;
  readonly forlust?: number;
}

export const PERSONAS: readonly Persona[] = [
  {
    namn: "lön 600 000, född 1980",
    inkomstar: 2026,
    fodelsear: 1980,
    lon: 600_000,
    pension: 0,
    kommunalskatt: "32.42",
    begravningsavgift: "0.292",
  },
  {
    namn: "lön 300 000, född 1990, Stockholm",
    inkomstar: 2026,
    fodelsear: 1990,
    lon: 300_000,
    pension: 0,
    kommunalskatt: "30.55",
    begravningsavgift: "0.07",
  },
  {
    namn: "lön 55 000, född 2000",
    inkomstar: 2026,
    fodelsear: 2000,
    lon: 55_000,
    pension: 0,
    kommunalskatt: "32.42",
    begravningsavgift: "0.292",
  },
  {
    namn: "lön 900 000, född 1975",
    inkomstar: 2026,
    fodelsear: 1975,
    lon: 900_000,
    pension: 0,
    kommunalskatt: "33.60",
    begravningsavgift: "0.292",
  },
  {
    namn: "pension 240 000, född 1955",
    inkomstar: 2026,
    fodelsear: 1955,
    lon: 0,
    pension: 240_000,
    kommunalskatt: "32.42",
    begravningsavgift: "0.292",
  },
  {
    namn: "pension 180 000, född 1960 (inte fyllt 66)",
    inkomstar: 2026,
    fodelsear: 1960,
    lon: 0,
    pension: 180_000,
    kommunalskatt: "32.42",
    begravningsavgift: "0.292",
  },
  {
    namn: "lön 200 000 och pension 150 000, född 1962",
    inkomstar: 2026,
    fodelsear: 1962,
    lon: 200_000,
    pension: 150_000,
    kommunalskatt: "30.84",
    begravningsavgift: "0.292",
  },
  {
    namn: "lön 400 000, född 1958 (fyllt 66)",
    inkomstar: 2026,
    fodelsear: 1958,
    lon: 400_000,
    pension: 0,
    kommunalskatt: "32.42",
    begravningsavgift: "0.292",
  },
  {
    namn: "lön 250 000 och pension 300 000, född 1957",
    inkomstar: 2026,
    fodelsear: 1957,
    lon: 250_000,
    pension: 300_000,
    kommunalskatt: "34.15",
    begravningsavgift: "0.285",
  },
  {
    namn: "lön 480 000 med kyrkoavgift, född 1985",
    inkomstar: 2026,
    fodelsear: 1985,
    lon: 480_000,
    pension: 0,
    kommunalskatt: "32.42",
    begravningsavgift: "0.292",
    kyrkoavgift: "1.13",
  },
  {
    namn: "lön 500 000, ISK 1 000 000, född 1978",
    inkomstar: 2026,
    fodelsear: 1978,
    lon: 500_000,
    pension: 0,
    kommunalskatt: "32.42",
    begravningsavgift: "0.292",
    isk: 1_000_000,
  },
  {
    namn: "lön 500 000, ISK 200 000 och KF 400 000, född 1978",
    inkomstar: 2026,
    fodelsear: 1978,
    lon: 500_000,
    pension: 0,
    kommunalskatt: "32.42",
    begravningsavgift: "0.292",
    isk: 200_000,
    kf: 400_000,
  },
  {
    namn: "pension 240 000, KF 1 000 000, född 1955",
    inkomstar: 2026,
    fodelsear: 1955,
    lon: 0,
    pension: 240_000,
    kommunalskatt: "32.42",
    begravningsavgift: "0.292",
    kf: 1_000_000,
  },
  {
    namn: "lön 600 000, vinst 80 000 och förlust 30 000, född 1980",
    inkomstar: 2026,
    fodelsear: 1980,
    lon: 600_000,
    pension: 0,
    kommunalskatt: "32.42",
    begravningsavgift: "0.292",
    vinst: 80_000,
    forlust: 30_000,
  },
  {
    namn: "lön 600 000, förlust 300 000 och vinst 10 000, KF 400 000, född 1980",
    inkomstar: 2026,
    fodelsear: 1980,
    lon: 600_000,
    pension: 0,
    kommunalskatt: "32.42",
    begravningsavgift: "0.292",
    kf: 400_000,
    vinst: 10_000,
    forlust: 300_000,
  },
  {
    namn: "lön 450 000, ISK 800 000 och förlust 60 000, född 1972",
    inkomstar: 2026,
    fodelsear: 1972,
    lon: 450_000,
    pension: 0,
    kommunalskatt: "31.10",
    begravningsavgift: "0.292",
    isk: 800_000,
    forlust: 60_000,
  },
  {
    namn: "pension 150 000, förlust 500 000, född 1950 (reduktionen begränsas av skatten)",
    inkomstar: 2026,
    fodelsear: 1950,
    lon: 0,
    pension: 150_000,
    kommunalskatt: "32.42",
    begravningsavgift: "0.292",
    forlust: 500_000,
  },
];

const kr = (kronor: number): Ore => ore(kronor * 100);
const constantAccount = (value: Ore) =>
  ({ kvartalsvarden: [value, value, value, value], insattningar: ore(0) }) as const;

/** What the engine computes for a persona, in whole kronor, keyed by Skatteverket's field names. */
export function engine(p: Persona): Record<string, number> {
  const skatt = inkomstskatt(p.inkomstar, {
    fodelsear: p.fodelsear,
    arbetsinkomst: kr(p.lon),
    pensionsinkomst: kr(p.pension),
    kommunalSkattesats: rateFromPercent(p.kommunalskatt),
    begravningsavgiftssats: rateFromPercent(p.begravningsavgift),
    ...(p.kyrkoavgift === undefined ? {} : { kyrkoavgiftssats: rateFromPercent(p.kyrkoavgift) }),
  }).result;
  const out: Record<string, number> = {
    faststalldForvarvsinkomst: skatt.faststalldForvarvsinkomst,
    grundavdrag: skatt.grundavdrag,
    beskattningsbarForvarvsinkomst: skatt.beskattningsbarForvarvsinkomst,
    kommunalInkomstskatt: skatt.kommunalInkomstskatt,
    statligInkomstskattForvarvsinkomst: skatt.statligInkomstskatt,
    allmanPensionsavgift: skatt.allmanPensionsavgift,
    begravningsavgift: skatt.begravningsavgift,
    kyrkoavgift: skatt.kyrkoavgift,
    publicServiceAvgift: skatt.publicServiceAvgift,
    skattereduktionAllmanPensionsavgift: skatt.skattereduktionPensionsavgift,
    skattereduktionArbetsinkomster: skatt.jobbskatteavdrag,
    skattereduktionForvarvsinkomst: skatt.skattereduktionForvarvsinkomst,
  };
  let slutlig = skatt.skatt;
  if ([p.isk, p.kf, p.vinst, p.forlust].some((v) => v !== undefined)) {
    const kfUnderlag = kfKapitalunderlag({
      vardeVidAretsIngang: kr(p.kf ?? 0),
      premierForstaHalvaret: ore(0),
      premierAndraHalvaret: ore(0),
    });
    const isk = iskSkatt(p.inkomstar, {
      konton: [constantAccount(kr(p.isk ?? 0))],
      kfUnderlag,
    }).result;
    const avdrag = skattefriGrundnivaAvdrag(p.inkomstar, {
      iskSchablonintakter: [isk.schablonintakt],
      kfUnderlag,
    }).result;
    const tillganglig = ore(
      skatt.kommunalInkomstskatt +
        skatt.statligInkomstskatt -
        skatt.skattereduktionPensionsavgift -
        skatt.jobbskatteavdrag -
        skatt.skattereduktionForvarvsinkomst,
    );
    const kapital = kapitalbeskattning(p.inkomstar, {
      schablonintakter: isk.schablonintakt,
      vinster: kr(p.vinst ?? 0),
      forluster: kr(p.forlust ?? 0),
      grundnivaAvdrag: avdrag.avdrag,
      tillgangligSkatt: tillganglig,
    }).result;
    out["schablonintaktIsk"] = isk.schablonintakt;
    out["avdragSkattefrittSparande"] = avdrag.avdrag;
    out["statligInkomstskattKapitalinkomst"] = kapital.skatt;
    out["skattereduktionUnderskottKapital"] = kapital.skattereduktion;
    slutlig = ore(slutlig + kapital.skatt - kapital.skattereduktion);
  }
  out["slutligSkatt"] = slutlig;
  // Skatteverket shows whole kronor; the engine's capital tax can carry öre.
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Math.floor(v / 100)]));
}

/** The request body the calculator's own web app sends, for a persona. */
export function request(p: Persona, schablonintaktIsk: number | null): unknown {
  const kyrko = p.kyrkoavgift === undefined ? null : Number(p.kyrkoavgift);
  return {
    grunduppgifter: {
      fodelsear: p.fodelsear,
      inkomstar: String(p.inkomstar),
      kommunkod: null,
      prognos: true,
      skattesatserTyp: 6,
      skatteAvgiftssatser: {
        avgiftssatsBegravningsavgift: Number(p.begravningsavgift),
        kommunalLandstingsSkattesats: Number(p.kommunalskatt),
        avgiftssatsKyrkoavgift: kyrko,
        avgiftssatsSamfundsavgift: null,
        summaKommunalskattAvgifter: null,
      },
    },
    tjansteinkomster: {
      hittillsUnderAret: { period: { fromDate: "", tomDate: "" } },
      restenAvAret: {
        inkomstFrom: 1,
        loneinkomsterResten: p.lon === 0 ? null : p.lon,
        allmanPensionTjanstepensionResten: p.pension === 0 ? null : p.pension,
        period: { fromDate: "", tomDate: "" },
      },
    },
    inkomsterKapital: {
      schablonintaktIsk,
      vinstAktierFondandelarMarknadsnoterade: p.vinst ?? null,
    },
    avdragKapital: {
      underlagSvenskKapForsakring: p.kf ?? null,
      forlustAktierFondandelarMarknadsnoterade: p.forlust ?? null,
    },
  };
}

interface Node {
  readonly apiText?: string;
  readonly value?: string;
  readonly fieldType?: string;
  readonly leafs?: readonly Node[];
}

/** Every amount line of the calculator's answer, by field name. Pure. */
export function flatten(node: Node, out: Record<string, number> = {}): Record<string, number> {
  for (const leaf of node.leafs ?? []) flatten(leaf, out);
  if (node.leafs === undefined && node.apiText !== undefined && node.value !== undefined) {
    if (/^-?\d+$/.test(node.value)) out[node.apiText] = Number(node.value);
  }
  return out;
}

/** Lines where the two differ. A line the calculator leaves out counts as zero. */
export function differences(
  ours: Record<string, number>,
  theirs: Record<string, number>,
): string[] {
  return Object.entries(ours)
    .filter(([key, value]) => (theirs[key] ?? 0) !== value)
    .map(
      ([key, value]) => `${key}: engine ${String(value)}, Skatteverket ${String(theirs[key] ?? 0)}`,
    );
}

export async function comparePersona(p: Persona): Promise<string[]> {
  const ours = engine(p);
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "user-agent": "rules-checker",
    },
    body: JSON.stringify(request(p, ours["schablonintaktIsk"] ?? null)),
  });
  if (!response.ok) throw new Error(`${String(response.status)} from Skatteverket's calculator`);
  return differences(ours, flatten((await response.json()) as Node));
}

if (process.argv[1]?.endsWith("skatteverket-kalkyl.ts")) {
  let failed = 0;
  for (const persona of PERSONAS) {
    const diff = await comparePersona(persona);
    console.log(`${diff.length === 0 ? "OK  " : "DIFF"} ${persona.namn}`);
    for (const line of diff) console.log(`       ${line}`);
    if (diff.length > 0) failed += 1;
  }
  console.log(
    `${String(PERSONAS.length - failed)} of ${String(PERSONAS.length)} personas match on every line.`,
  );
  process.exitCode = failed === 0 ? 0 : 1;
}
