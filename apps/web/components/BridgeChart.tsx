"use client";

import { scaleLinear } from "d3-scale";
import { area, curveMonotoneX, line } from "d3-shape";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import type { ChartRow } from "@/lib/chart-rows";
import { formatWholeKr } from "@/lib/format";

/**
 * The charts. They are drawn at the real width of their container, so text keeps one size on
 * every screen. Series keep a fixed order and color (wage, pension, savings); a shortfall is
 * hatched and always named in text as well. Every chart has a pointer read-out, and the same
 * numbers are available as a table.
 */

const SERIES = [
  { key: "lonEfterSkatt", label: "Lön efter skatt", className: "s1" },
  { key: "pensionEfterSkatt", label: "Pension efter skatt", className: "s2" },
  { key: "uttag", label: "Uttag ur sparandet", className: "s3" },
  { key: "underskott", label: "Underskott: pengarna räcker inte", className: "s-bad" },
] as const;

const EASE = [0.22, 0.7, 0.2, 1] as const;
const DURATION = 0.45;

/** The width of the element the chart sits in, kept up to date. */
function useWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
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
  return { ref, width };
}

function compactKr(ore: number): string {
  const kr = ore / 100;
  const f = (n: number) => n.toLocaleString("sv-SE", { maximumFractionDigits: 1 });
  if (Math.abs(kr) >= 1_000_000) return `${f(kr / 1_000_000)} mnkr`;
  if (Math.abs(kr) >= 1_000) return `${f(kr / 1_000)} tkr`;
  return `${f(kr)} kr`;
}

/** How many years apart the labels under the axis can be without touching. */
function tickStep(slot: number, minGap: number): number {
  return [1, 2, 5, 10, 20].find((step) => slot * step >= minGap) ?? 20;
}

/**
 * Whether a year gets a label under the axis: the first always, then every `step` years of
 * age, but not one that would sit on top of the first label, and not the last.
 */
function visaTick(alder: number, index: number, count: number, step: number, slot: number) {
  if (index === 0) return true;
  return alder % step === 0 && index !== count - 1 && index * slot >= TICK_GAP;
}

const TICK_GAP = 46;

function indexAt(event: MouseEvent<SVGRectElement>, count: number): number {
  const box = event.currentTarget.getBoundingClientRect();
  const share = (event.clientX - box.left) / box.width;
  return Math.min(count - 1, Math.max(0, Math.floor(share * count)));
}

function Tooltip(props: {
  x: number;
  width: number;
  title: string;
  rows: readonly { label: string; value: string; className?: string }[];
  total?: { label: string; value: string };
}) {
  const boxWidth = Math.min(250, props.width - 16);
  const left = Math.min(props.width - boxWidth - 4, Math.max(4, props.x - boxWidth / 2));
  return (
    <div className="chart-tip" style={{ left, width: boxWidth }} aria-hidden="true">
      <strong>{props.title}</strong>
      <dl>
        {props.rows.map((row) => (
          <div key={row.label}>
            <dt>
              {row.className ? <span className={`swatch ${row.className}`} /> : null}
              {row.label}
            </dt>
            <dd>{row.value}</dd>
          </div>
        ))}
        {props.total ? (
          <div className="total">
            <dt>{props.total.label}</dt>
            <dd>{props.total.value}</dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}

function AxisLabels(props: { height: number }) {
  return (
    <>
      <text x={0} y={props.height - 24} className="tick faint">
        Ålder
      </text>
      <text x={0} y={props.height - 9} className="tick faint">
        År
      </text>
    </>
  );
}

/**
 * The bridge: for every year, where the money to live on comes from. Stacked columns, markers
 * for the year work stops and the year a pension starts, and a read-out for the year under the
 * pointer. With `onSelect`, a click or the arrow keys choose a year for the page to show.
 */
export function BridgeChart(props: {
  rows: readonly ChartRow[];
  selected?: number;
  onSelect?: (index: number) => void;
  compact?: boolean;
}) {
  const { rows, selected, onSelect, compact = false } = props;
  const { ref, width } = useWidth(720);
  const [hover, setHover] = useState<number | null>(null);
  const reduced = useReducedMotion();
  const hatchId = useId();

  const narrow = width < 520;
  const height = compact ? 240 : narrow ? 280 : 340;
  const pad = { top: 56, right: 6, bottom: 44, left: narrow ? 56 : 62 };
  const innerW = Math.max(10, width - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;
  const n = Math.max(rows.length, 1);
  const slot = innerW / n;
  const barW = Math.max(2, Math.min(30, slot * 0.78));
  const totals = rows.map((r) => r.lonEfterSkatt + r.pensionEfterSkatt + r.uttag + r.underskott);
  const y = scaleLinear()
    .domain([0, Math.max(...totals, 1)])
    .nice(4)
    .range([pad.top + innerH, pad.top]);
  const xCenter = (i: number) => pad.left + i * slot + slot / 2;
  const step = tickStep(slot, TICK_GAP);
  const used = SERIES.filter((s) => rows.some((row) => row[s.key] > 0));

  // The year work stops and the year the first pension is paid.
  const stopIndex = rows.findIndex(
    (r, i) => i > 0 && r.lonEfterSkatt === 0 && (rows[i - 1]?.lonEfterSkatt ?? 0) > 0,
  );
  const pensionIndex = rows.findIndex((r) => r.pensionEfterSkatt > 0);
  const markers = [
    stopIndex > 0
      ? {
          index: stopIndex,
          label: pensionIndex === stopIndex ? "Lön slutar · Pension börjar" : "Slutar arbeta",
          flagga: true,
        }
      : null,
    pensionIndex > 0 && pensionIndex !== stopIndex
      ? { index: pensionIndex, label: "Pension börjar", flagga: false }
      : null,
  ].filter((m): m is { index: number; label: string; flagga: boolean } => m !== null);

  // The years between the last wage and the first pension: the bridge itself.
  const gap =
    stopIndex > 0 && pensionIndex > stopIndex ? { from: stopIndex, to: pensionIndex } : null;

  const active = hover ?? selected ?? null;
  const hoverRow = hover === null ? undefined : rows[hover];
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (onSelect === undefined || selected === undefined) return;
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (delta === 0) return;
    event.preventDefault();
    onSelect(Math.min(rows.length - 1, Math.max(0, selected + delta)));
  };

  return (
    <figure className="chart">
      <ul className="legend">
        {used.map((s) => (
          <li key={s.key}>
            <span className={`swatch ${s.className}`} aria-hidden="true" />
            {s.label}
          </li>
        ))}
        {gap ? (
          <li>
            <span className="swatch gap" aria-hidden="true" />
            Åren mellan lön och pension ({gap.to - gap.from} år)
          </li>
        ) : null}
      </ul>
      <div
        ref={ref}
        className="chart-plot"
        role="group"
        aria-label={
          onSelect
            ? "Diagram: var pengarna kommer ifrån varje år. Välj år med piltangenterna. Samma siffror finns i tabellen under diagrammet."
            : "Diagram: var pengarna kommer ifrån varje år. Samma siffror finns i tabellen under diagrammet."
        }
        {...(onSelect ? { tabIndex: 0, onKeyDown: onKey } : {})}
      >
        <svg width={width} height={height} aria-hidden="true">
          <defs>
            <pattern
              id={hatchId}
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="6" height="6" className="hatch-bg" />
              <line x1="0" y1="0" x2="0" y2="6" className="hatch-line" />
            </pattern>
            {(["s1", "s2", "s3"] as const).map((name) => (
              <linearGradient key={name} id={`${hatchId}-${name}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={`var(--${name})`} stopOpacity="1" />
                <stop offset="100%" stopColor={`var(--${name})`} stopOpacity="0.72" />
              </linearGradient>
            ))}
          </defs>
          {y.ticks(4).map((t) => (
            <g key={t}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y(t)}
                y2={y(t)}
                className={t === 0 ? "axis" : "grid"}
              />
              <text
                x={pad.left - 8}
                y={y(t)}
                className="tick"
                textAnchor="end"
                dominantBaseline="middle"
              >
                {compactKr(t)}
              </text>
            </g>
          ))}
          {active !== null ? (
            <rect
              x={pad.left + active * slot}
              y={pad.top}
              width={slot}
              height={innerH}
              rx={3}
              className="selected"
            />
          ) : null}
          {rows.map((row, index) => {
            let base = 0;
            const x = xCenter(index) - barW / 2;
            const rx = Math.min(4, barW / 3);
            return (
              <g key={row.ar}>
                {SERIES.map((s) => {
                  const value = row[s.key];
                  if (value <= 0) return null;
                  const y0 = y(base);
                  base += value;
                  const y1 = y(base);
                  const h = Math.max(0, y0 - y1 - (barW > 5 ? 1.5 : 0));
                  const fill = {
                    style: {
                      fill:
                        s.key === "underskott"
                          ? `url(#${hatchId})`
                          : `url(#${hatchId}-${s.className})`,
                    },
                  };
                  return reduced ? (
                    <rect
                      key={s.key}
                      x={x}
                      y={y1}
                      width={barW}
                      height={h}
                      rx={rx}
                      className={s.className}
                      {...fill}
                    />
                  ) : (
                    <motion.rect
                      key={s.key}
                      x={x}
                      width={barW}
                      rx={rx}
                      className={s.className}
                      {...fill}
                      initial={{ y: y(0), height: 0 }}
                      animate={{ y: y1, height: h }}
                      transition={{
                        duration: DURATION,
                        ease: EASE,
                        delay: Math.min(index * 0.006, 0.3),
                      }}
                    />
                  );
                })}
                {visaTick(row.alder, index, rows.length, step, slot) ? (
                  <>
                    <text
                      x={xCenter(index)}
                      y={height - 24}
                      textAnchor="middle"
                      className="tick strong"
                    >
                      {row.alder}
                    </text>
                    <text
                      x={xCenter(index)}
                      y={height - 9}
                      textAnchor="middle"
                      className="tick faint"
                    >
                      {row.ar}
                    </text>
                  </>
                ) : null}
              </g>
            );
          })}
          {gap ? (
            <line
              x1={pad.left + gap.from * slot}
              x2={pad.left + gap.to * slot}
              y1={pad.top + innerH + 4}
              y2={pad.top + innerH + 4}
              className="gap-line"
            />
          ) : null}
          {markers.map((m, i) => {
            const mx = pad.left + m.index * slot;
            // Two markers close together get a lane each, so that neither the icons nor the
            // labels touch. A label near the right edge goes to the left of its line.
            const other = markers[i === 0 ? 1 : 0];
            const trangt = other !== undefined && Math.abs(other.index - m.index) * slot < 150;
            // About 6.4 px a letter at this size, plus the icon.
            const bredd = 18 + m.label.length * 6.4;
            const flip = mx + bredd > width - pad.right;
            // No room on either side: the label goes above the icon, kept inside the plot.
            const ovanfor = flip && mx - bredd < 0;
            const cy = pad.top - (trangt ? (i === 0 ? 38 : 14) : 24 - i * 6);
            return (
              <g key={m.label}>
                <line x1={mx} x2={mx} y1={cy + 10} y2={pad.top + innerH} className="marker" />
                <circle cx={mx} cy={cy} r={10} className="bubble" />
                {m.flagga ? (
                  <path
                    d={`M${String(mx - 3)} ${String(cy + 5)}V${String(cy - 5)}h6.5l-1.8 2.6 1.8 2.6H${String(mx - 3)}`}
                    className="bubble-icon"
                  />
                ) : (
                  <path
                    d={`M${String(mx - 4.5)} ${String(cy + 1)}a4.5 4.5 0 0 1 9 0M${String(mx)} ${String(cy - 3.5)}v-1.8M${String(mx - 5.5)} ${String(cy + 4)}h11`}
                    className="bubble-icon"
                  />
                )}
                <text
                  x={
                    ovanfor
                      ? Math.min(Math.max(mx, bredd / 2), width - bredd / 2)
                      : mx + (flip ? -15 : 15)
                  }
                  y={ovanfor ? cy - 18 : cy}
                  className="tick strong"
                  dominantBaseline="middle"
                  textAnchor={ovanfor ? "middle" : flip ? "end" : "start"}
                >
                  {m.label}
                </text>
              </g>
            );
          })}
          <AxisLabels height={height} />
          <rect
            x={pad.left}
            y={pad.top}
            width={innerW}
            height={innerH}
            className="hit"
            onPointerMove={(event) => {
              setHover(indexAt(event, rows.length));
            }}
            onPointerLeave={() => {
              setHover(null);
            }}
            onClick={(event) => {
              onSelect?.(indexAt(event, rows.length));
            }}
          />
        </svg>
        {hover !== null && hoverRow !== undefined ? (
          <Tooltip
            x={xCenter(hover)}
            width={width}
            title={`${String(hoverRow.ar)} · ${String(hoverRow.alder)} år`}
            rows={SERIES.filter((s) => hoverRow[s.key] > 0).map((s) => ({
              label: s.key === "underskott" ? "Underskott" : s.label,
              value: formatWholeKr(hoverRow[s.key]),
              className: s.className,
            }))}
            total={{
              label: "Sparande vid årets slut",
              value: formatWholeKr(hoverRow.tillgangarVidAretsSlut),
            }}
          />
        ) : null}
      </div>
      {compact ? null : (
        <details className="chart-table">
          <summary>Visa som tabell</summary>
          <div className="table-wrap">
            <table className="years">
              <thead>
                <tr>
                  <th scope="col">År</th>
                  <th scope="col">Ålder</th>
                  <th scope="col">Lön efter skatt</th>
                  <th scope="col">Pension efter skatt</th>
                  <th scope="col">Uttag</th>
                  <th scope="col">Underskott</th>
                  <th scope="col">Sparande vid årets slut</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.ar}>
                    <td>{row.ar}</td>
                    <td>{row.alder}</td>
                    <td>{formatWholeKr(row.lonEfterSkatt)}</td>
                    <td>{formatWholeKr(row.pensionEfterSkatt)}</td>
                    <td>{formatWholeKr(row.uttag)}</td>
                    <td>{formatWholeKr(row.underskott)}</td>
                    <td>{formatWholeKr(row.tillgangarVidAretsSlut)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </figure>
  );
}

interface Serie {
  readonly label: string;
  readonly values: readonly number[];
}

/** A path that glides to its new shape when the numbers change. */
function Glide(props: { d: string | null; className?: string; fill?: string; still: boolean }) {
  if (props.d === null) return null;
  const rest = {
    ...(props.className === undefined ? {} : { className: props.className }),
    ...(props.fill === undefined ? {} : { fill: props.fill }),
  };
  return props.still ? (
    <path d={props.d} {...rest} />
  ) : (
    <motion.path
      {...rest}
      initial={false}
      animate={{ d: props.d }}
      transition={{ duration: DURATION, ease: EASE }}
    />
  );
}

/**
 * A band between a low and a high line with the middle line drawn through it, over the years
 * of the plan. With `paths`, every single run is drawn faintly behind the band (the history
 * chart): runs where the money ran out are drawn in the shortfall color.
 */
function BandChart(props: {
  years: readonly { ar: number; alder: number }[];
  low: Serie;
  mid: Serie;
  high: Serie;
  paths?: readonly { values: readonly number[]; failed: boolean }[];
  ariaLabel: string;
}) {
  const { years, low, mid, high, paths } = props;
  const { ref, width } = useWidth(720);
  const [hover, setHover] = useState<number | null>(null);
  const reduced = useReducedMotion() === true;
  const clipId = useId();
  const gradientId = useId();

  const narrow = width < 520;
  const height = narrow ? 260 : 320;
  const pad = { top: 14, right: narrow ? 74 : 104, bottom: 44, left: narrow ? 66 : 68 };
  const innerW = Math.max(10, width - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;
  const n = Math.max(years.length, 1);
  const x = (i: number) => pad.left + (n === 1 ? 0 : (i / (n - 1)) * innerW);
  // Single runs can end far above the band; the axis follows the band and they leave the top.
  const top = Math.max(...high.values, ...mid.values, 1) * (paths ? 1.15 : 1);
  const y = scaleLinear()
    .domain([0, top])
    .nice(4)
    .range([pad.top + innerH, pad.top]);
  const ceiling = y.domain()[1] ?? top;
  const path = line<number>()
    .x((_, i) => x(i))
    .y((v) => y(v))
    .curve(curveMonotoneX);
  const band = area<number>()
    .x((_, i) => x(i))
    .y0((_, i) => y(low.values[i] ?? 0))
    .y1((v) => y(v))
    .curve(curveMonotoneX);
  const step = tickStep(innerW / n, TICK_GAP);

  // Keep the three end labels apart when the lines end close together.
  const series = [high, mid, low];
  const endY = series.map((s) => y(Math.min(s.values.at(-1) ?? 0, ceiling)));
  // Labels are placed in the order their lines end, at least a line apart, and pushed back
  // up if the lowest would leave the plot. A moved label gets a leader line to its true end.
  const LABEL_GAP = 17;
  const ordning = series.map((_, i) => i).sort((a, b) => (endY[a] ?? 0) - (endY[b] ?? 0));
  const labelY = [...endY];
  ordning.forEach((index, n) => {
    const previous = n === 0 ? -Infinity : (labelY[ordning[n - 1] ?? 0] ?? 0);
    labelY[index] = Math.max(endY[index] ?? 0, previous + LABEL_GAP);
  });
  const over = (labelY[ordning.at(-1) ?? 0] ?? 0) - (pad.top + innerH);
  if (over > 0) ordning.forEach((index) => (labelY[index] = (labelY[index] ?? 0) - over));

  // The first year the lowest line reaches nothing, after having held something.
  const emptyIndex = low.values.findIndex(
    (v, i) => i > 0 && v <= 0 && (low.values[i - 1] ?? 0) > 0,
  );
  const emptyYear = emptyIndex > 0 ? years[emptyIndex] : undefined;

  const hoverYear = hover === null ? undefined : years[hover];
  return (
    <figure className="chart">
      {emptyYear ? (
        <p className="chart-note">
          <span className="swatch empty" aria-hidden="true" />
          {low.label}: sparandet är slut {emptyYear.ar}, vid {emptyYear.alder} år.
        </p>
      ) : null}
      <div ref={ref} className="chart-plot" role="group" aria-label={props.ariaLabel}>
        <svg width={width} height={height} aria-hidden="true">
          <defs>
            <clipPath id={clipId}>
              <rect x={pad.left} y={pad.top - 2} width={innerW} height={innerH + 3} />
            </clipPath>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--s3)" stopOpacity="0.34" />
              <stop offset="100%" stopColor="var(--s3)" stopOpacity="0.07" />
            </linearGradient>
          </defs>
          {y.ticks(4).map((t) => (
            <g key={t}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y(t)}
                y2={y(t)}
                className={t === 0 ? "axis" : "grid"}
              />
              <text
                x={pad.left - 8}
                y={y(t)}
                className="tick"
                textAnchor="end"
                dominantBaseline="middle"
              >
                {compactKr(t)}
              </text>
            </g>
          ))}
          <g clipPath={`url(#${clipId})`}>
            {paths?.map((p, i) => (
              <path
                key={i}
                d={path([...p.values]) ?? ""}
                className={p.failed ? "run failed" : "run"}
              />
            ))}
            <Glide d={band([...high.values])} fill={`url(#${gradientId})`} still={reduced} />
            <Glide d={path([...low.values])} className="line thin" still={reduced} />
            <Glide d={path([...high.values])} className="line thin" still={reduced} />
            <Glide d={path([...mid.values])} className="line" still={reduced} />
          </g>
          {emptyIndex > 0 ? (
            <g>
              <line
                x1={x(emptyIndex)}
                x2={x(emptyIndex)}
                y1={pad.top}
                y2={pad.top + innerH}
                className="marker empty"
              />
              <circle cx={x(emptyIndex)} cy={pad.top + innerH} r={4.5} className="empty-dot" />
            </g>
          ) : null}
          {series.map((s, i) =>
            Math.abs((labelY[i] ?? 0) - (endY[i] ?? 0)) > 2 ? (
              <line
                key={s.label}
                x1={width - pad.right + 1}
                x2={width - pad.right + 6}
                y1={endY[i]}
                y2={labelY[i]}
                className="leader"
              />
            ) : null,
          )}
          {series.map((s, i) => (
            <text
              key={s.label}
              x={width - pad.right + 8}
              y={labelY[i]}
              className={i === 1 ? "tick strong" : "tick"}
              dominantBaseline="middle"
            >
              {s.label}
            </text>
          ))}
          {years.map((year, i) =>
            visaTick(year.alder, i, years.length, step, innerW / n) ? (
              <g key={year.ar}>
                <text x={x(i)} y={height - 24} className="tick strong" textAnchor="middle">
                  {year.alder}
                </text>
                <text x={x(i)} y={height - 9} className="tick faint" textAnchor="middle">
                  {year.ar}
                </text>
              </g>
            ) : null,
          )}
          <AxisLabels height={height} />
          {hover !== null ? (
            <g>
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1={pad.top}
                y2={pad.top + innerH}
                className="guide"
              />
              {series.map((s) => (
                <circle
                  key={s.label}
                  cx={x(hover)}
                  cy={y(Math.min(s.values[hover] ?? 0, ceiling))}
                  r={4.5}
                  className="dot"
                />
              ))}
            </g>
          ) : null}
          <rect
            x={pad.left}
            y={pad.top}
            width={innerW}
            height={innerH}
            className="hit"
            onPointerMove={(event) => {
              const box = event.currentTarget.getBoundingClientRect();
              const share = (event.clientX - box.left) / box.width;
              setHover(Math.min(n - 1, Math.max(0, Math.round(share * (n - 1)))));
            }}
            onPointerLeave={() => {
              setHover(null);
            }}
          />
        </svg>
        {hover !== null && hoverYear !== undefined ? (
          <Tooltip
            x={x(hover)}
            width={width}
            title={`${String(hoverYear.ar)} · ${String(hoverYear.alder)} år`}
            rows={series.map((s) => ({
              label: s.label,
              value: formatWholeKr(s.values[hover] ?? 0),
            }))}
          />
        ) : null}
      </div>
      <details className="chart-table">
        <summary>Visa som tabell</summary>
        <div className="table-wrap">
          <table className="years">
            <thead>
              <tr>
                <th scope="col">År</th>
                <th scope="col">Ålder</th>
                {[low, mid, high].map((s) => (
                  <th scope="col" key={s.label}>
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {years.map((year, i) => (
                <tr key={year.ar}>
                  <td>{year.ar}</td>
                  <td>{year.alder}</td>
                  {[low, mid, high].map((s) => (
                    <td key={s.label}>{formatWholeKr(s.values[i] ?? 0)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

/** The savings over time under each return assumption. */
export function BalanceChart(props: {
  scenarios: readonly { label: string; rows: readonly ChartRow[] }[];
}) {
  const [low, mid, high] = props.scenarios;
  if (low === undefined || mid === undefined || high === undefined) return null;
  const serie = (s: { label: string; rows: readonly ChartRow[] }): Serie => ({
    label: s.label,
    values: s.rows.map((r) => r.tillgangarVidAretsSlut),
  });
  return (
    <BandChart
      years={mid.rows.map((r) => ({ ar: r.ar, alder: r.alder }))}
      low={serie(low)}
      mid={serie(mid)}
      high={serie(high)}
      ariaLabel="Diagram: sparandets värde vid slutet av varje år med försiktig, mellan och gynnsam avkastning. Samma siffror finns i tabellen under diagrammet."
    />
  );
}

/**
 * The plan through history: every historical period as its own thin line, with the band
 * between the lowest and the highest tenth and the middle on top.
 */
export function HistoryChart(props: {
  years: readonly { ar: number; alder: number }[];
  percentiler: readonly { p10: number; median: number; p90: number }[];
  forlopp: readonly { haller: boolean; tillgangarVidAretsSlut: readonly number[] }[];
  /** False when the runs are put together from history and are not periods that happened. */
  historiska: boolean;
}) {
  const failed = props.forlopp.some((f) => !f.haller);
  const ett = props.historiska ? "En historisk period" : "Ett förlopp";
  return (
    <>
      <ul className="legend">
        <li>
          <span className="swatch line-run" aria-hidden="true" />
          {ett}
        </li>
        {failed ? (
          <li>
            <span className="swatch line-run failed" aria-hidden="true" />
            {props.historiska
              ? "En period där pengarna tog slut"
              : "Ett förlopp där pengarna tar slut"}
          </li>
        ) : null}
        <li>
          <span className="swatch s3" aria-hidden="true" />
          Mitten, med bandet mellan lägsta och högsta tiondelen
        </li>
      </ul>
      <BandChart
        years={props.years}
        low={{ label: "Lägsta tiondelen", values: props.percentiler.map((p) => p.p10) }}
        mid={{ label: "Mitten", values: props.percentiler.map((p) => p.median) }}
        high={{ label: "Högsta tiondelen", values: props.percentiler.map((p) => p.p90) }}
        paths={props.forlopp.map((f) => ({
          values: f.tillgangarVidAretsSlut,
          failed: !f.haller,
        }))}
        ariaLabel={`Diagram: sparandets värde år för år i varje ${props.historiska ? "historisk period" : "förlopp"}, med mitten och bandet mellan lägsta och högsta tiondelen. Samma siffror finns i tabellen under diagrammet.`}
      />
    </>
  );
}
