/**
 * Rule checker (ADR 0006). Compares the stored figures with the official sources that can be
 * read by a program, and watches the cited laws and the pages that have no API. It prints its
 * findings and exits with 1 if there are any. It never changes data.
 *
 * Run: pnpm --filter check-rules check
 */
import { DATA_YEARS } from "../../../packages/rules/data/index";
import {
  compareLaw,
  compareScalar,
  parseScbYearValues,
  parseStatslanerantaCsv,
  rateAtEndOfNovember,
  type Finding,
} from "./compare";
import { AWAITING_BELOPP_OCH_PROCENT, LAWS } from "./laws";
import { PENSIONSALDRAR, PENSIONSALDRAR_SOURCE } from "../../../packages/rules/data/pensionsaldrar";
import { diffPensionsaldrar, parsePensionsaldrar } from "./pensionsaldrar";
import { comparePersona, PERSONAS } from "./skatteverket-kalkyl";
import { diffTable, fetchSkattesatser } from "./skattesatser";

const SCB = "https://statistikdatabasen.scb.se/api/v2/tables";
const RIKSGALDEN_CSV =
  "https://www.riksgalden.se/globalassets/dokument_sve/statslaneranta/statslanerantor.csv";
const SKV_BELOPP_INDEX =
  "https://www.skatteverket.se/privat/skatter/beloppochprocent.4.18e1b10334ebe8bc80004109.html";

async function get(url: string): Promise<Response> {
  const response = await fetch(url, { headers: { "user-agent": "rules-checker" } });
  if (!response.ok) throw new Error(`${String(response.status)} from ${url}`);
  return response;
}

async function scbYearValues(
  table: string,
  years: readonly number[],
): Promise<Map<number, string>> {
  const query =
    `?lang=sv&valueCodes%5BContentsCode%5D=*&valueCodes%5BTid%5D=${years.join(",")}` +
    "&outputFormat=json-stat2";
  return parseScbYearValues(await (await get(`${SCB}/${table}/data${query}`)).json());
}

/** Run one check; a source that cannot be reached is a finding, not a crash. */
async function attempt(name: string, check: () => Promise<Finding[]>): Promise<Finding[]> {
  try {
    return await check();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return [{ kind: "attention", message: `${name}: check could not run (${reason})` }];
  }
}

const years = Object.keys(DATA_YEARS).map(Number);
const figuresOf = (year: number) => DATA_YEARS[year] ?? [];

const findings = (
  await Promise.all([
    attempt("SCB prisbasbelopp", async () => {
      const [pbb, forhojt] = await Promise.all([
        scbYearValues("TAB598", years),
        scbYearValues("TAB597", years),
      ]);
      return years.flatMap((y) => [
        ...compareScalar(y, figuresOf(y), "basbelopp.prisbasbelopp", pbb.get(y), "SCB TAB598"),
        ...compareScalar(
          y,
          figuresOf(y),
          "basbelopp.forhojt_prisbasbelopp",
          forhojt.get(y),
          "SCB TAB597",
        ),
      ]);
    }),
    attempt("Riksgälden statslåneränta", async () => {
      const rows = parseStatslanerantaCsv(await (await get(RIKSGALDEN_CSV)).text());
      return years.flatMap((y) =>
        compareScalar(
          y,
          figuresOf(y),
          "statslaneranta.november_aret_fore",
          rateAtEndOfNovember(rows, y),
          "Riksgälden CSV",
        ),
      );
    }),
    ...years.map((y) =>
      attempt(`Skatteverket skattesatser ${String(y)}`, async () => {
        const official = await fetchSkattesatser(y);
        const stored = (id: string): Readonly<Record<string, string>> => {
          const f = figuresOf(y).find((x) => x.id === id);
          return f?.kind === "table" ? f.values : {};
        };
        const lines = [
          ...diffTable(
            "kommunalskatt.kommun",
            stored("kommunalskatt.kommun"),
            official.kommunalskatt,
          ),
          ...diffTable(
            "kommunalskatt.region",
            stored("kommunalskatt.region"),
            official.regionskatt,
          ),
          ...diffTable(
            "begravningsavgift.kommun",
            stored("begravningsavgift.kommun"),
            official.begravningsavgift,
          ),
          ...diffTable(
            "kyrkoavgift.forsamling",
            stored("kyrkoavgift.forsamling"),
            official.kyrkoavgift,
          ),
        ];
        if (lines.length === 0) return [];
        const shown = lines.slice(0, 10).join("; ");
        const more = lines.length > 10 ? ` (and ${String(lines.length - 10)} more)` : "";
        return [
          {
            kind: "difference" as const,
            message: `${String(y)} skattesatser: ${String(lines.length)} differences. ${shown}${more}. Run the import again and review the diff.`,
          },
        ];
      }),
    ),
    attempt("Pensionsmyndigheten pensionsåldrar", async () => {
      const page = parsePensionsaldrar(await (await get(PENSIONSALDRAR_SOURCE.url)).text());
      const lines = diffPensionsaldrar(PENSIONSALDRAR, page);
      if (lines.length === 0) return [];
      return [
        {
          kind: "difference" as const,
          message: `Pension ages per birth year differ from Pensionsmyndigheten's page (its forecast is redone every year): ${lines.join("; ")}. Update packages/rules/data/pensionsaldrar.ts, including which ages are decided.`,
        },
      ];
    }),
    attempt("Skatteverket's calculator", async () => {
      // Invented personas through Skatteverket's own "Räkna ut din skatt", line by line.
      const out: Finding[] = [];
      for (const persona of PERSONAS.filter((p) => years.includes(p.inkomstar))) {
        const lines = await comparePersona(persona);
        if (lines.length > 0) {
          out.push({
            kind: "difference",
            message: `Skatteverket's calculator disagrees for "${persona.namn}" (${String(persona.inkomstar)}): ${lines.join("; ")}`,
          });
        }
      }
      return out;
    }),
    ...LAWS.map((law) =>
      attempt(`Riksdagen ${law.sfs}`, async () => {
        const url = `https://data.riksdagen.se/dokumentstatus/sfs-${law.sfs.replace(":", "-")}.json`;
        const json = (await (await get(url)).json()) as {
          dokumentstatus?: { dokument?: { subtitel?: string } };
        };
        return compareLaw(law, json.dokumentstatus?.dokument?.subtitel);
      }),
    ),
    attempt("Skatteverket Belopp och procent", async () => {
      // No API for these constants. Report when a page for a year appears that the data does
      // not cover yet, or covers only in part, so its figures can be read and entered.
      const html = await (await get(SKV_BELOPP_INDEX)).text();
      const published = new Set(
        [...html.matchAll(/Belopp och procent (\d{4})/g)].map((m) => Number(m[1])),
      );
      const out: Finding[] = [];
      const next = Math.max(...years) + 1;
      if (published.has(next)) {
        out.push({
          kind: "attention",
          message: `Skatteverket has published "Belopp och procent ${String(next)}": add the year.`,
        });
      }
      for (const y of AWAITING_BELOPP_OCH_PROCENT) {
        if (published.has(y)) {
          out.push({
            kind: "attention",
            message: `Skatteverket has published "Belopp och procent ${String(y)}". The ${String(y)} data was entered before it existed: compare every figure and the open points in the year's README.`,
          });
        }
      }
      for (const y of years) {
        const hasIncomeTax = figuresOf(y).some((f) => f.id.startsWith("inkomstskatt."));
        if (published.has(y) && !hasIncomeTax) {
          out.push({
            kind: "attention",
            message: `Skatteverket's "Belopp och procent ${String(y)}" is published but the ${String(y)} data has no income tax figures yet.`,
          });
        }
      }
      return out;
    }),
  ])
).flat();

if (findings.length === 0) {
  console.log(`Rule check passed for income years ${years.join(", ")}.`);
} else {
  for (const f of findings) console.log(`[${f.kind}] ${f.message}`);
  process.exitCode = 1;
}
