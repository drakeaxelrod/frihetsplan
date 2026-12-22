"use client";

import { scaleLinear } from "d3-scale";
import { area, curveMonotoneX, line } from "d3-shape";
import { useEffect, useId, useRef, useState } from "react";
import { formatDate } from "@/lib/format";
import { arMellan, summa, vardeVid, type Avstamning, type Planbana } from "@/lib/uppfoljning";

/**
 * Actual savings at each check-in, drawn over the course the plan expected: a band between the
 * careful and the favourable assumption with the middle as a dashed line.
 */
const kr = (n: number) => `${Math.round(n).toLocaleString("sv-SE")} kr`;
const compact = (n: number) =>
  Math.abs(n) >= 1_000_000
    ? `${(n / 1_000_000).toLocaleString("sv-SE", { maximumFractionDigits: 1 })} mnkr`
    : `${Math.round(n / 1000).toLocaleString("sv-SE")} tkr`;

export function ProgressChart(props: {
  bana: Planbana;
  planensDatum: string;
  avstamningar: readonly Avstamning[];
}) {
  const { bana, planensDatum } = props;
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  const [hover, setHover] = useState<number | null>(null);
  const gradientId = useId();
  useEffect(() => {
    const element = ref.current;
    if (element === null) return;
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width;
      if (next !== undefined && next > 0) setWidth(Math.round(next));
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  const punkter = [...props.avstamningar]
    .sort((a, b) => a.datum.localeCompare(b.datum))
    .map((a) => ({ a, t: Math.max(0, arMellan(planensDatum, a.datum)), v: summa(a) }));
  const sista = punkter.at(-1)?.t ?? 0;
  // Show the years so far and some of the road ahead.
  const span = Math.min(bana.mellan.length, Math.max(5, Math.ceil(sista) + 4));
  const steps = Array.from({ length: span * 4 + 1 }, (_, i) => i / 4);
  const serie = (values: readonly number[]) => steps.map((t) => vardeVid(bana.start, values, t));
  const low = serie(bana.forsiktig);
  const mid = serie(bana.mellan);
  const high = serie(bana.gynnsam);

  const narrow = width < 520;
  const height = narrow ? 280 : 360;
  const pad = { top: 18, right: narrow ? 22 : 26, bottom: 34, left: narrow ? 64 : 68 };
  const innerW = Math.max(10, width - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;
  const x = scaleLinear()
    .domain([0, span])
    .range([pad.left, pad.left + innerW]);
  const all = [...high, ...low, ...punkter.map((p) => p.v)];
  const y = scaleLinear()
    .domain([Math.min(...all) * 0.94, Math.max(...all) * 1.04])
    .nice(4)
    .range([pad.top + innerH, pad.top]);
  const curve = line<number>()
    .x((_, i) => x(steps[i] ?? 0))
    .y((v) => y(v))
    .curve(curveMonotoneX);
  const band = area<number>()
    .x((_, i) => x(steps[i] ?? 0))
    .y0((_, i) => y(low[i] ?? 0))
    .y1((v) => y(v))
    .curve(curveMonotoneX);
  const faktisk = line<{ t: number; v: number }>()
    .x((p) => x(p.t))
    .y((p) => y(p.v))
    .curve(curveMonotoneX);
  const yta = area<{ t: number; v: number }>()
    .x((p) => x(p.t))
    .y0(pad.top + innerH)
    .y1((p) => y(p.v))
    .curve(curveMonotoneX);
  const startAr = Number(planensDatum.slice(0, 4));
  const hp = hover === null ? undefined : punkter[hover];
  const sistaPunkt = punkter.at(-1);

  return (
    <figure className="chart">
      <ul className="legend">
        <li>
          <span className="swatch s3" aria-hidden="true" />
          Ditt sparande vid varje avstämning
        </li>
        <li>
          <span className="swatch line-plan" aria-hidden="true" />
          Planen, mellanantagandet
        </li>
        <li>
          <span className="swatch band" aria-hidden="true" />
          Planen, från försiktigt till gynnsamt antagande
        </li>
      </ul>
      <div
        ref={ref}
        className="chart-plot"
        role="group"
        aria-label="Diagram: ditt sparande vid varje avstämning jämfört med vad planen räknade med. Samma siffror finns i listan över avstämningar."
      >
        <svg width={width} height={height} aria-hidden="true">
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--s3)" stopOpacity="0.3" />
              <stop offset="100%" stopColor="var(--s3)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {y.ticks(4).map((t) => (
            <g key={t}>
              <line x1={pad.left} x2={pad.left + innerW} y1={y(t)} y2={y(t)} className="grid" />
              <text
                x={pad.left - 8}
                y={y(t)}
                className="tick"
                textAnchor="end"
                dominantBaseline="middle"
              >
                {compact(t)}
              </text>
            </g>
          ))}
          {Array.from({ length: span + 1 }, (_, i) => i)
            // Every other year when they would not fit side by side.
            .filter((i) => innerW / Math.max(span, 1) >= 54 || i % 2 === 0)
            .map((i) => (
              <text
                key={i}
                x={x(i)}
                y={height - 10}
                className="tick"
                textAnchor={i === span ? "end" : "middle"}
              >
                {startAr + i}
              </text>
            ))}
          <path d={band(high) ?? ""} className="plan-band" />
          <path d={curve(mid) ?? ""} className="plan-line" />
          {punkter.length > 1 ? <path d={yta(punkter) ?? ""} fill={`url(#${gradientId})`} /> : null}
          {punkter.length > 1 ? <path d={faktisk(punkter) ?? ""} className="actual-line" /> : null}
          {punkter.map((p, i) => (
            <circle
              key={p.a.id}
              cx={x(p.t)}
              cy={y(p.v)}
              r={hover === i ? 7 : 5}
              className="actual-dot"
              onPointerEnter={() => {
                setHover(i);
              }}
              onPointerLeave={() => {
                setHover(null);
              }}
            />
          ))}
          {sistaPunkt ? (
            <text
              x={x(sistaPunkt.t)}
              y={y(sistaPunkt.v) - 14}
              className="tick strong"
              textAnchor={
                x(sistaPunkt.t) > pad.left + innerW - 90
                  ? "end"
                  : x(sistaPunkt.t) < pad.left + 66
                    ? "start"
                    : "middle"
              }
            >
              Senaste avstämning
            </text>
          ) : null}
        </svg>
        {hp ? (
          <div
            className="chart-tip"
            style={{ left: Math.min(width - 236, Math.max(4, x(hp.t) - 115)), width: 230 }}
            aria-hidden="true"
          >
            <strong>{formatDate(hp.a.datum)}</strong>
            <dl>
              <div>
                <dt>Ditt sparande</dt>
                <dd>{kr(hp.v)}</dd>
              </div>
              <div>
                <dt>Planen räknade med</dt>
                <dd>{kr(vardeVid(bana.start, bana.mellan, hp.t))}</dd>
              </div>
              <div className="total">
                <dt>Skillnad</dt>
                <dd>{kr(hp.v - vardeVid(bana.start, bana.mellan, hp.t))}</dd>
              </div>
            </dl>
          </div>
        ) : null}
      </div>
    </figure>
  );
}
