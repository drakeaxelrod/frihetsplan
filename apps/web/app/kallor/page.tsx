import { DATA_YEARS, PENSIONSALDRAR_SOURCE, TJANSTEPENSIONSAVTAL } from "@frihetsplan/rules";
import type { Metadata } from "next";
import { formatDate, formatDecimal } from "@/lib/format";
import { FIGURE_LABELS, UNIT_LABELS } from "@/lib/labels";
import { DEFAULT_YEAR } from "@/lib/years";

export const metadata: Metadata = {
  title: "Källor: varje siffra i uträkningarna",
  description:
    "Alla skattesatser, gränser och belopp som Frihetsplan räknar med, med källan och dagen den lästes.",
};

export default function Page() {
  const figurer = DATA_YEARS[DEFAULT_YEAR] ?? [];
  return (
    <article className="prose">
      <p className="eyebrow">Källor</p>
      <h1>Varje siffra, varifrån den kommer och när den lästes</h1>
      <p className="lead">
        Det här är alla regler och belopp som uträkningarna använder för inkomståret {DEFAULT_YEAR}.
        Ingen siffra är vår egen: var och en är hämtad från källan bredvid.
      </p>
      <div className="table-wrap">
        <table className="years sources-table">
          <thead>
            <tr>
              <th scope="col">Regel</th>
              <th scope="col">Värde</th>
              <th scope="col">Källa</th>
              <th scope="col">Läst</th>
            </tr>
          </thead>
          <tbody>
            {figurer.map((f) => (
              <tr key={f.id}>
                <th scope="row">{FIGURE_LABELS[f.id] ?? f.id}</th>
                <td>
                  {f.kind === "scalar"
                    ? `${formatDecimal(f.value)} ${UNIT_LABELS[f.unit] ?? ""}`.trimEnd()
                    : `Tabell, ${String(Object.keys(f.values).length)} värden`}
                </td>
                <td>
                  <a href={f.source.url} rel="noopener noreferrer" target="_blank">
                    {f.source.title}
                  </a>
                </td>
                <td>{formatDate(f.source.readOn)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Pensionsåldrar och tjänstepensionsavtal</h2>
      <ul className="sources">
        <li>
          <span>Riktålder och lägsta ålder för allmän pension, per födelseår</span>
          <a href={PENSIONSALDRAR_SOURCE.url} rel="noopener noreferrer" target="_blank">
            {PENSIONSALDRAR_SOURCE.title}
          </a>
          <small>Läst {formatDate(PENSIONSALDRAR_SOURCE.readOn)}</small>
        </li>
        {Object.values(TJANSTEPENSIONSAVTAL).flatMap((a) =>
          a.kallor.map((k) => (
            <li key={`${a.namn} ${k.url}`}>
              <span>{a.namn}: åldrar och tider för uttag</span>
              <a href={k.url} rel="noopener noreferrer" target="_blank">
                {k.title}
              </a>
              <small>Läst {formatDate(k.readOn)}</small>
            </li>
          )),
        )}
      </ul>
      <p>
        Under varje resultat på sidan finns dessutom stegen i uträkningen och just de regler som
        användes. Reglerna jämförs regelbundet med källorna av ett program, och ändras något visas
        det här.
      </p>
    </article>
  );
}
