import { figure, figuresUsed, type TraceStep, type TraceValue } from "@frihetsplan/rules";
import { formatDate, formatDecimal, formatKr, formatRate } from "@/lib/format";
import { FIGURE_LABELS, KEY_LABELS, STEP_LABELS, textValue, UNIT_LABELS } from "@/lib/labels";

function show(key: string, value: TraceValue): string {
  if (value === null) return "–";
  const kind = KEY_LABELS[key]?.kind;
  if (typeof value === "boolean") return value ? "Ja" : "Nej";
  if (typeof value === "number") return kind === "tal" ? String(value) : formatKr(value);
  if (kind === "sats") return formatRate(value);
  if (kind === "kronor_text") return `${formatDecimal(value)} kr`;
  return textValue(value);
}

/** Steps whose result is a rate, not an amount. */
const RATE_STEPS = new Set(["isk.schablonsats"]);

function Step({ step }: { step: TraceStep }) {
  return (
    <li className="trace-step">
      <div className="trace-head">
        <span>{STEP_LABELS[step.kind] ?? step.kind}</span>
        <strong>
          {typeof step.output === "string" && RATE_STEPS.has(step.kind)
            ? formatRate(step.output)
            : show(step.kind, step.output)}
        </strong>
      </div>
      <dl>
        {Object.entries(step.inputs).map(([key, value]) => (
          <div key={key}>
            <dt>{KEY_LABELS[key]?.label ?? key}</dt>
            <dd>{show(key, value)}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

function Sources({ trace, year }: { trace: readonly TraceStep[]; year: number }) {
  const ids = figuresUsed(trace);
  if (ids.length === 0) return null;
  return (
    <>
      <h4>Regler och källor för inkomståret {year}</h4>
      <ul className="sources">
        {ids.map((id) => {
          const f = figure(year, id);
          const unit = UNIT_LABELS[f.unit] ?? "";
          return (
            <li key={id}>
              <span>
                {FIGURE_LABELS[id] ?? id}
                {f.kind === "scalar"
                  ? `: ${formatDecimal(f.value)} ${unit}`.trimEnd()
                  : " (tabell)"}
              </span>
              <a href={f.source.url} rel="noopener noreferrer" target="_blank">
                {f.source.title}
              </a>
              <small>Läst {formatDate(f.source.readOn)}</small>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** "Visa uträkningen": every step of a calculation, and the figures with their sources. */
export function TraceView({ trace, year }: { trace: readonly TraceStep[]; year: number }) {
  return (
    <details className="trace">
      <summary>Visa uträkningen</summary>
      <ol>
        {trace.map((step, index) => (
          <Step key={`${step.kind}-${String(index)}`} step={step} />
        ))}
      </ol>
      <Sources trace={trace} year={year} />
    </details>
  );
}
