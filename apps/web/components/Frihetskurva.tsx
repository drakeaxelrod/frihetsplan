"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { RETURN_ASSUMPTIONS } from "@/lib/assumptions";
import {
  frihetskurva,
  hogstaSparande,
  sparkravForAr,
  tidigasteAr,
  type Sparkrav,
} from "@/lib/malbild";
import { tolka, type PlanData } from "@/lib/plan";
import { hushallMedAvstamning, type Avstamning } from "@/lib/uppfoljning";
import { DEFAULT_YEAR } from "@/lib/years";

const STEG = 1000;
const kr = (v: number) => `${v.toLocaleString("sv-SE")} kr`;

/**
 * Frihetskurvan: what saving per month does to the earliest year to stop, one staircase for
 * each return assumption. Every point is a full search by the projection; nothing is drawn
 * between the points that was not calculated, which is why the lines are steps.
 */
export function Frihetskurva(props: {
  plan: PlanData;
  senaste: Avstamning | null;
  visas: boolean;
}) {
  const regelAr = DEFAULT_YEAR;
  const hushall = useMemo(
    () => hushallMedAvstamning(props.plan, regelAr, props.senaste),
    [props.plan, regelAr, props.senaste],
  );
  const avkastning = useMemo(() => {
    const t = tolka(props.plan, regelAr);
    return t.ok ? t.plan.avkastning : null;
  }, [props.plan, regelAr]);
  const nu = hushall
    ? Math.round(hushall.personer.reduce((sum, p) => sum + p.sparandePerAr, 0) / 1200 / 100) * 100
    : 0;
  // The curve ends where the saving would be more than the wage after tax.
  const tak = useMemo(() => (hushall ? hogstaSparande(hushall) : 0), [hushall]);
  const onskat = Math.max(20_000, Math.ceil((nu * 2) / 5000) * 5000);
  const kapad = tak < onskat;
  const nivaer = useMemo(() => {
    const max = Math.max(
      STEG,
      Math.ceil(nu / STEG) * STEG,
      Math.min(onskat, Math.floor(tak / STEG) * STEG),
    );
    return Array.from({ length: max / STEG + 1 }, (_, i) => i * STEG);
  }, [nu, onskat, tak]);
  const [linjer, setLinjer] = useState<readonly (readonly (number | null)[])[]>([]);
  const [vald, setVald] = useState<number | null>(null);
  const [skrivet, setSkrivet] = useState<string | null>(null);
  // The exact answer for a saving between the points of the curve, and the next step down.
  const [exakt, setExakt] = useState<{ kronor: number; ar: (number | null)[] } | null>(null);
  const [nasta, setNasta] = useState<{ fran: number; till: number; krav: Sparkrav } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(680);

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
    // The plot is only on the page once the lines are worked out, so measure it then.
  }, [linjer.length]);

  // One assumption at a time, so that the page stays responsive while it is worked out.
  useEffect(() => {
    if (hushall === null || avkastning === null || !props.visas) return;
    let aktuell = true;
    const klara: (number | null)[][] = [];
    const timers = avkastning.map((realAvkastning, i) =>
      window.setTimeout(
        () => {
          if (!aktuell) return;
          klara.push(frihetskurva({ ...hushall, realAvkastning }, nivaer));
          // Shown when all three are there: a chart with one line missing would mislead.
          if (i === avkastning.length - 1) setLinjer(klara);
        },
        80 + i * 120,
      ),
    );
    return () => {
      aktuell = false;
      timers.forEach((timer) => {
        window.clearTimeout(timer);
      });
    };
  }, [hushall, avkastning, nivaer, props.visas]);

  // A saving that is not on the thousand is worked out by itself, so that the read-out is
  // never an estimate from the neighbouring points.
  useEffect(() => {
    const kronor = vald ?? nu;
    if (hushall === null || avkastning === null || kronor % STEG === 0) return;
    let aktuell = true;
    const timer = window.setTimeout(() => {
      const ar = avkastning.map(
        (realAvkastning) => frihetskurva({ ...hushall, realAvkastning }, [kronor])[0] ?? null,
      );
      if (aktuell) setExakt({ kronor, ar });
    }, 200);
    return () => {
      aktuell = false;
      window.clearTimeout(timer);
    };
  }, [hushall, avkastning, vald, nu]);

  // What the next year earlier takes, from the plan as it stands, by the same search as the
  // target solver uses. It shares the saving as the curve does, so the two agree.
  useEffect(() => {
    if (hushall === null || !props.visas) return;
    let aktuell = true;
    const timer = window.setTimeout(() => {
      const fran = tidigasteAr(hushall);
      if (fran === null || fran - 1 < hushall.startAr) {
        if (aktuell) setNasta(null);
        return;
      }
      const krav = sparkravForAr(hushall, fran - 1);
      if (aktuell) setNasta({ fran, till: fran - 1, krav });
    }, 600);
    return () => {
      aktuell = false;
      window.clearTimeout(timer);
    };
  }, [hushall, props.visas]);

  if (hushall === null) return null;
  const en = hushall.personer.length === 1 ? hushall.personer[0] : undefined;
  const visa = (ar: number | null) =>
    ar === null ? "inget år" : en ? `${String(ar - en.fodelsear)} år` : String(ar);
  const klar = linjer.length === 3;
  const kanda = linjer.flat().filter((y): y is number => typeof y === "number");
  const [minAr, maxAr] = kanda.length > 0 ? [Math.min(...kanda), Math.max(...kanda)] : [0, 1];
  const narrow = width < 520;
  const height = narrow ? 260 : 320;
  const pad = { top: 16, right: narrow ? 78 : 96, bottom: 40, left: 52 };
  const innerW = Math.max(10, width - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;
  const maxKr = nivaer.at(-1) ?? 1;
  const x = (kronor: number) => pad.left + (kronor / maxKr) * innerW;
  // Earlier years stand higher.
  const y = (ar: number) =>
    pad.top + (maxAr === minAr ? 0.5 : (ar - minAr) / (maxAr - minAr)) * innerH;
  // A label on the axis needs about 56 px: fewer of them where the chart is narrow.
  const xSteg =
    [5000, 10_000, 20_000, 50_000].find((steg) => (steg / maxKr) * innerW >= 56) ?? 50_000;
  const trappa = (linje: readonly (number | null)[]): string => {
    let d = "";
    let penna = false;
    linje.forEach((ar, i) => {
      const kronor = nivaer[i] ?? 0;
      if (ar === null) {
        penna = false;
        return;
      }
      const till = x(Math.min(kronor + STEG, maxKr));
      d += `${penna ? "L" : "M"}${String(x(kronor))} ${String(y(ar))}L${String(till)} ${String(y(ar))}`;
      penna = true;
    });
    return d;
  };
  const artal = Array.from({ length: maxAr - minAr + 1 }, (_, i) => minAr + i).filter(
    (ar) => maxAr - minAr <= 8 || (ar - minAr) % 2 === 0,
  );
  const valt = Math.min(maxKr, Math.max(0, vald ?? nu));
  const lasAv = () => {
    if (skrivet !== null && skrivet !== "") {
      setVald(Math.min(maxKr, Math.round(Number(skrivet) / 100) * 100));
    }
    setSkrivet(null);
  };
  const index = Math.min(nivaer.length - 1, Math.round(valt / STEG));
  const paRutnatet = valt % STEG === 0;
  // The years to read out: from the curve on a thousand, else the exact answer when it is in.
  const avlast: readonly (number | null)[] | null = paRutnatet
    ? linjer.map((l) => l[index] ?? null)
    : exakt?.kronor === valt
      ? exakt.ar
      : null;
  // Where each line begins, when it does not begin at zero: below that no year holds.
  const borjar = linjer.map((l) => {
    const i = l.findIndex((ar) => ar !== null);
    return i > 0 ? (nivaer[i] ?? null) : null;
  });
  const STIL = ["thin dashed", "", "thin dotted"];
  // End labels kept a line apart, in the order the lines end.
  const slut = linjer.map((l) => l.at(-1) ?? null);
  const ordning = slut
    .map((ar, i) => ({ ar, i }))
    .filter((p): p is { ar: number; i: number } => p.ar !== null)
    .sort((a, b) => a.ar - b.ar);
  const etikettY: Record<number, number> = {};
  ordning.forEach((p, n) => {
    const fore = n === 0 ? -Infinity : (etikettY[ordning[n - 1]?.i ?? 0] ?? 0);
    etikettY[p.i] = Math.max(y(p.ar), fore + 16);
  });

  return (
    <div className="panel" style={{ marginTop: "1.5rem" }}>
      <h2>Frihetskurvan: vad gör sparandet med året?</h2>
      {!klar ? (
        <p className="empty">Räknar.</p>
      ) : (
        <>
          <p className="answer" aria-live="polite">
            Med {kr(valt)} per månad:{" "}
            {avlast === null
              ? "räknar."
              : `${RETURN_ASSUMPTIONS.map(
                  (a, i) => `${a.label.toLowerCase()} ${visa(avlast[i] ?? null)}`,
                ).join(", ")}.`}
            {valt === nu ? " Det är sparandet i planen." : ""}
          </p>
          <figure className="chart">
            <div ref={ref} className="chart-plot">
              <svg
                width={width}
                height={height}
                aria-hidden="true"
                onClick={(event) => {
                  // A click in the plot picks the saving under the pointer, to the hundred.
                  const box = event.currentTarget.getBoundingClientRect();
                  const andel = (event.clientX - box.left - pad.left) / innerW;
                  if (andel < 0 || andel > 1) return;
                  setVald(Math.round((andel * maxKr) / 100) * 100);
                }}
              >
                {artal.map((ar) => (
                  <g key={ar}>
                    <line
                      x1={pad.left}
                      x2={pad.left + innerW}
                      y1={y(ar)}
                      y2={y(ar)}
                      className="grid"
                    />
                    <text
                      x={pad.left - 8}
                      y={y(ar)}
                      className="tick"
                      textAnchor="end"
                      dominantBaseline="middle"
                    >
                      {en ? `${String(ar - en.fodelsear)} år` : ar}
                    </text>
                  </g>
                ))}
                {nivaer
                  .filter((kronor) => kronor % xSteg === 0)
                  .map((kronor) => (
                    <text
                      key={kronor}
                      x={x(kronor)}
                      y={height - 14}
                      className="tick"
                      textAnchor={kronor === 0 ? "start" : kronor === maxKr ? "end" : "middle"}
                    >
                      {kronor === 0 ? "0 kr" : `${String(kronor / 1000)} tkr`}
                    </text>
                  ))}
                <line x1={x(nu)} x2={x(nu)} y1={pad.top} y2={pad.top + innerH} className="marker" />
                <line
                  x1={x(valt)}
                  x2={x(valt)}
                  y1={pad.top}
                  y2={pad.top + innerH}
                  className="guide"
                />
                {linjer.map((l, i) => (
                  <path
                    key={RETURN_ASSUMPTIONS[i]?.label}
                    d={trappa(l)}
                    className={`curve ${STIL[i] ?? ""}`}
                    fill="none"
                  />
                ))}
                {(avlast ?? []).map((ar, i) => {
                  return ar === null ? null : (
                    <circle
                      key={RETURN_ASSUMPTIONS[i]?.label}
                      cx={x(valt)}
                      cy={y(ar)}
                      r={4.5}
                      className="dot"
                    />
                  );
                })}
                {ordning.map((p) => (
                  <text
                    key={p.i}
                    x={pad.left + innerW + 8}
                    y={etikettY[p.i]}
                    className={p.i === 1 ? "tick strong" : "tick"}
                    dominantBaseline="middle"
                  >
                    {RETURN_ASSUMPTIONS[p.i]?.label}
                  </text>
                ))}
              </svg>
            </div>
          </figure>
          {borjar.some((b) => b !== null) ? (
            <p className="hint">
              {borjar
                .map((b, i) =>
                  b === null
                    ? null
                    : `${RETURN_ASSUMPTIONS[i]?.label ?? ""}: inget slutår håller under ${kr(b)} i månaden, så linjen börjar där.`,
                )
                .filter((t) => t !== null)
                .join(" ")}
            </p>
          ) : null}
          {kapad ? (
            <p className="hint">
              Kurvan slutar vid {kr(nivaer.at(-1) ?? 0)} i månaden: mer än {kr(tak)} går inte att
              spara av lönen efter skatt med sparandet fördelat som i planen.
            </p>
          ) : null}
          <div className="field curve-slider">
            <label htmlFor="kurva-spar">Sparande per månad att läsa av</label>
            <div style={{ paddingLeft: pad.left - 8, paddingRight: pad.right - 8 }}>
              <input
                id="kurva-spar"
                type="range"
                min={0}
                max={maxKr}
                step={100}
                value={valt}
                onChange={(event) => {
                  setVald(Number(event.target.value));
                }}
              />
            </div>
            <p className="actions">
              <label htmlFor="kurva-belopp" className="visually-hidden">
                Sparande per månad, i kronor
              </label>
              <input
                id="kurva-belopp"
                className="narrow"
                inputMode="numeric"
                value={skrivet ?? String(valt)}
                onChange={(event) => {
                  // Kept as typed until the field is left, so a figure can be typed digit by digit.
                  setSkrivet(event.target.value.replace(/\D/g, "").slice(0, 7));
                }}
                onBlur={lasAv}
                onKeyDown={(event) => {
                  if (event.key === "Enter") lasAv();
                }}
              />
              <span>kr per månad</span>
              {valt !== nu ? (
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    setVald(null);
                  }}
                >
                  Tillbaka till planens {kr(nu)}
                </button>
              ) : null}
            </p>
          </div>
          {nasta ? (
            <p className="next-year">
              <strong>Nästa år tidigare.</strong>{" "}
              {nasta.krav.utfall === "spara_mer"
                ? `Ytterligare ${kr(nasta.krav.krPerManad)} i månaden flyttar tidigaste ${en ? "ålder" : "år"} från ${visa(nasta.fran)} till ${visa(nasta.till)}, med mellanantagandet.`
                : nasta.krav.utfall === "haller_redan"
                  ? `Planen håller redan för ${visa(nasta.till)}, med mellanantagandet.`
                  : `Att nå ${visa(nasta.till)} går inte med mer sparande av lönen efter skatt, fördelat som i planen, med mellanantagandet.`}
            </p>
          ) : null}
          <details className="chart-table">
            <summary>Visa som tabell</summary>
            <div className="table-wrap">
              <table className="years">
                <thead>
                  <tr>
                    <th scope="col">Sparande per månad</th>
                    {RETURN_ASSUMPTIONS.map((a) => (
                      <th scope="col" key={a.label}>
                        {a.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {nivaer.map((kronor, i) => (
                    <tr key={kronor}>
                      <th scope="row">{kr(kronor)}</th>
                      {linjer.map((l, n) => (
                        <td key={RETURN_ASSUMPTIONS[n]?.label}>{visa(l[i] ?? null)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
      <p className="hint">
        Tidigaste {en ? "ålder" : "år"} att sluta arbeta för varje sparande per månad, från och med
        nu, med allt annat i planen lika. Den streckade lodräta linjen är sparandet i planen.
        Linjerna är trappor eftersom uträkningen görs i hela år: ett steg är ett år, och där en
        linje är platt ändrar mer sparande inte året. De tre antagandena har inga sannolikheter.
        {hushall.personer.some((p) => p.sparaTillAlder !== undefined)
          ? " Sparandet räknas till den ålder då det upphör i planen."
          : ""}
      </p>
    </div>
  );
}
