"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { BridgeChart } from "@/components/BridgeChart";
import {
  exempel,
  EXEMPELGRANSER,
  exempelMaxSparande,
  EXEMPELVAL,
  type Exempel,
  type Exempelval,
} from "@/lib/exempel";
import { formatWholeKr } from "@/lib/format";

function formatMnkr(ore: number): string {
  return `${(ore / 100_000_000).toLocaleString("sv-SE", { maximumFractionDigits: 1 })} mnkr`;
}

// Today on the first row (wage, saving), later on the second (stop age, spending).
const REGLAGE: readonly {
  id: keyof Exempelval;
  namn: string;
  varde: (v: number) => string;
}[] = [
  {
    id: "lon",
    namn: "Lön före skatt",
    varde: (v) => `${v.toLocaleString("sv-SE")} kr/mån`,
  },
  {
    id: "sparande",
    namn: "Sparar",
    varde: (v) => `${v.toLocaleString("sv-SE")} kr/mån`,
  },
  { id: "slutaVid", namn: "Slutar arbeta vid", varde: (v) => `${String(v)} år` },
  {
    id: "utgifter",
    namn: "Utgifter efter jobbet",
    varde: (v) => `${v.toLocaleString("sv-SE")} kr/mån`,
  },
];

/**
 * The example on the front page, with three things the visitor can move. Every figure is
 * calculated again by the same engine as the plan uses. `start` is the example as built with
 * the site, so that the page has its figures before any script has run.
 */
export function LevandeExempel(props: { start: Exempel }) {
  const [val, setVal] = useState<Exempelval>(EXEMPELVAL);
  // The figures are worked out for `lugnt`, which follows `val` when the browser has time.
  // While the two differ, what is on the page belongs to the earlier settings and is marked so.
  const lugnt = useDeferredValue(val);
  const ex = useMemo(() => (lugnt === EXEMPELVAL ? props.start : exempel(lugnt)), [lugnt, props]);
  const raknar = lugnt !== val;
  const [visaRaknar, setVisaRaknar] = useState(false);
  useEffect(() => {
    if (!raknar) return;
    // Shown only if the calculation takes long enough to notice.
    const timer = window.setTimeout(() => {
      setVisaRaknar(true);
    }, 180);
    return () => {
      window.clearTimeout(timer);
      setVisaRaknar(false);
    };
  }, [raknar]);
  const sistaAlder = EXEMPELGRANSER.slutaVid.max;
  const maxSparande = useMemo(() => exempelMaxSparande(val.lon), [val.lon]);
  return (
    <div className="showcase" id="exempel">
      <div className="example">
        <div className="example-head">
          <h2>Var pengarna kommer ifrån, år för år</h2>
          <span className="tag">Räkneexempel med påhittade siffror</span>
        </div>
        <div className="sliders">
          {REGLAGE.map((r) => (
            <div className="field" key={r.id}>
              <label htmlFor={`ex-${r.id}`}>
                {r.namn} <strong>{r.varde(val[r.id])}</strong>
              </label>
              <input
                id={`ex-${r.id}`}
                type="range"
                min={EXEMPELGRANSER[r.id].min}
                max={r.id === "sparande" ? maxSparande : EXEMPELGRANSER[r.id].max}
                step={EXEMPELGRANSER[r.id].steg}
                value={val[r.id]}
                onChange={(event) => {
                  const nytt = { ...val, [r.id]: Number(event.target.value) };
                  // A lower wage lowers what can be saved.
                  setVal({
                    ...nytt,
                    sparande: Math.min(nytt.sparande, exempelMaxSparande(nytt.lon)),
                  });
                }}
              />
            </div>
          ))}
        </div>
        <p className="today" aria-live="polite">
          Av lönen blir {Math.floor(ex.forstaAr.efterSkatt / 1200).toLocaleString("sv-SE")} kr kvar
          i månaden efter skatt. {val.sparande.toLocaleString("sv-SE")} kr sparas och{" "}
          {Math.max(0, Math.floor(ex.forstaAr.efterSkatt / 1200) - val.sparande).toLocaleString(
            "sv-SE",
          )}{" "}
          kr är kvar att leva på i dag:{" "}
          {ex.forstaAr.efterSkatt > 0
            ? String(Math.round((val.sparande * 120000) / ex.forstaAr.efterSkatt))
            : "0"}{" "}
          % av lönen efter skatt sparas. Lönen ändrar hur mycket som går att spara; året ändras
          först när sparandet gör det.
        </p>
        <div className={raknar ? "example-result stale" : "example-result"} aria-busy={raknar}>
          {visaRaknar ? <p className="recalc">Räknar om …</p> : null}
          <ul className="stats" aria-live="polite">
            <li className={ex.haller ? undefined : "bad"}>
              <span>Slutar vid {ex.slutaVid} år</span>
              <strong>
                {ex.haller
                  ? `Håller till ${String(ex.tillAlder)} år`
                  : `Slut vid ${String(ex.slutVid ?? "")} år`}
              </strong>
            </li>
            <li>
              <span>Tidigaste ålder som håller</span>
              <strong>{ex.tidigast === null ? "Ingen prövad" : `${String(ex.tidigast)} år`}</strong>
            </li>
            <li>
              <span>Sparat när lönen upphör</span>
              <strong>{formatMnkr(ex.sparatVidSlut)}</strong>
            </li>
          </ul>
          <p className="example-verdict">
            {ex.haller
              ? ex.tidigast !== null && ex.tidigast < ex.slutaVid
                ? `Pengarna räcker till ${String(ex.tillAlder)} års ålder. Vald ålder är ${String(ex.slutaVid)} år; den tidigaste som håller med samma siffror är ${String(ex.tidigast)} år.`
                : `Pengarna räcker till ${String(ex.tillAlder)} års ålder. ${String(ex.slutaVid)} år är också den tidigaste ålder som håller.`
              : ex.tidigast === null
                ? `Målet nås inte med de här antagandena. Om du slutar vid ${String(ex.slutaVid)} års ålder tar pengarna slut när du är ${String(ex.slutVid ?? "")}. Ingen ålder upp till ${String(sistaAlder)} år håller.`
                : `Om du slutar vid ${String(ex.slutaVid)} års ålder tar pengarna slut när du är ${String(ex.slutVid ?? "")}. Den tidigaste ålder som håller med samma siffror är ${String(ex.tidigast)} år.`}{" "}
            {ex.haller ? null : (
              <button
                type="button"
                className="link"
                onClick={() => {
                  document.getElementById("ex-slutaVid")?.focus();
                }}
              >
                Ändra reglagen och se vad som behöver ändras
              </button>
            )}
          </p>
          <BridgeChart rows={ex.rows} compact />
          <dl className="example-year">
            <div>
              <dt>Första året, lön före skatt</dt>
              <dd>{formatWholeKr(ex.forstaAr.lon)}</dd>
            </div>
            <div>
              <dt>Skatt och avgifter</dt>
              <dd>− {formatWholeKr(ex.forstaAr.skatt)}</dd>
            </div>
            <div>
              <dt>Kvar efter skatt</dt>
              <dd>{formatWholeKr(ex.forstaAr.efterSkatt)}</dd>
            </div>
          </dl>
        </div>
        <p className="hint">
          En person som är {ex.alderNu} år i dag, räknad med {ex.avkastning} % avkastning per år
          efter inflation. Sparandet går upp till lönen efter skatt, och pensionerna i exemplet är
          desamma vilken lön du än väljer. Dra i reglagen eller använd piltangenterna. I din egen
          plan ser du tre antaganden, inte ett, och där finns inget tak för beloppen.
        </p>
        <p className="example-next">
          <Link href="/plan/" className="button">
            Räkna med mina egna siffror
          </Link>
        </p>
      </div>
    </div>
  );
}
