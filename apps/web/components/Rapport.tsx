"use client";

import { useEffect, useState } from "react";
import { MILSTOLPE, STRESSNAMN } from "@/components/Malbildspanel";
import { formatDate } from "@/lib/format";
import { harSparstopp, SPARSTOPP_NOT, type PlanData } from "@/lib/plan";
import { frihetsrapport, type Frihetsrapport } from "@/lib/rapport";
import type { Avstamning } from "@/lib/uppfoljning";
import { DEFAULT_YEAR } from "@/lib/years";

const kr = (v: number) => `${Math.round(Math.abs(v)).toLocaleString("sv-SE")} kr`;
const tecken = (v: number) => `${v < 0 ? "−" : "+"}${kr(v)}`;
const ar = (n: number) => `${String(Math.abs(n))} år`;

/**
 * Frihetsrapporten: the latest check-in against the one before, on one page that can be
 * printed or saved. It states what the calculation gives and leaves the conclusions to the
 * reader.
 */
export function Rapport(props: {
  plan: PlanData;
  planensDatum: string;
  avstamningar: readonly Avstamning[];
  visas: boolean;
}) {
  const regelAr = DEFAULT_YEAR;
  const [rapport, setRapport] = useState<Frihetsrapport | null | "raknar">("raknar");
  useEffect(() => {
    if (!props.visas) return;
    let aktuell = true;
    const timer = window.setTimeout(() => {
      const r = frihetsrapport(props.plan, regelAr, props.planensDatum, props.avstamningar);
      if (aktuell) setRapport(r);
    }, 80);
    return () => {
      aktuell = false;
      window.clearTimeout(timer);
    };
  }, [props.plan, regelAr, props.planensDatum, props.avstamningar, props.visas]);

  if (!props.visas) return null;
  if (rapport === "raknar") {
    return (
      <div className="panel" style={{ marginTop: "1.5rem" }}>
        <h2>Frihetsrapport</h2>
        <p className="empty">Räknar.</p>
      </div>
    );
  }
  if (rapport === null) {
    return (
      <div className="panel" style={{ marginTop: "1.5rem" }}>
        <h2>Frihetsrapport</h2>
        <p>
          Rapporten bygger på avstämningar. Gör en första avstämning, så finns det något att
          rapportera; från den andra ser du vad som har ändrats.
        </p>
      </div>
    );
  }
  const r = rapport;
  const flytt =
    r.tidigastNu !== null && r.tidigastForra !== null ? r.tidigastNu - r.tidigastForra : null;
  const marginalAr = r.tidigastNu === null ? null : r.malAr - r.tidigastNu;
  const storst =
    r.insatt === null || r.varde === null
      ? null
      : Math.abs(r.varde) > Math.abs(r.insatt)
        ? "Värdeförändringen står för den större delen av förändringen."
        : Math.abs(r.varde) < Math.abs(r.insatt)
          ? "Insättningarna står för den större delen av förändringen."
          : "Insättningar och värdeförändring står för lika mycket.";

  return (
    <article className="panel report" style={{ marginTop: "1.5rem" }}>
      <header>
        <p className="eyebrow">Frihetsrapport</p>
        <h2>{formatDate(r.datum)}</h2>
        <p className="hint">
          {r.forraDatum
            ? `Jämfört med avstämningen ${formatDate(r.forraDatum)}.`
            : "Det här är första avstämningen, så det finns ingen tidigare att jämföra med."}{" "}
          Räknat med reglerna för {regelAr} och mellanantagandet om inget annat står.
        </p>
      </header>

      <section>
        <h3>Sedan förra avstämningen</h3>
        {r.forandring === null ? (
          <p>På kontona i planen finns {kr(r.nu)}.</p>
        ) : (
          <>
            <p className="report-figure">{tecken(r.forandring)}</p>
            <p>
              På kontona i planen finns nu {kr(r.nu)}.{" "}
              {r.insatt !== null && r.varde !== null
                ? `Av förändringen är ${kr(r.insatt)} insatt och ${tecken(r.varde)} värdeförändring. ${storst ?? ""}`
                : "Hur mycket som är insatt är inte angivet, så förändringen går inte att dela upp."}
            </p>
          </>
        )}
      </section>

      <section>
        <h3>Mot planen</h3>
        <dl className="rows">
          <div className="row">
            <dt>Mot planens bana den dagen</dt>
            <dd>
              {r.motPlanen === 0
                ? "Precis på banan"
                : `${kr(r.motPlanen)} ${r.motPlanen > 0 ? "före" : "efter"}`}
            </dd>
          </div>
          <div className="row">
            <dt>Tidigaste möjliga slutår</dt>
            <dd>
              {r.tidigastNu ?? "Inget år"}
              {flytt === null
                ? ""
                : flytt === 0
                  ? ", samma som förra gången"
                  : `, ${ar(flytt)} ${flytt < 0 ? "tidigare" : "senare"} än förra gången`}
            </dd>
          </div>
          <div className="row">
            <dt>Ditt mål i planen</dt>
            <dd>
              {r.malAr}
              {marginalAr === null
                ? ""
                : marginalAr === 0
                  ? ", samma år som prognosen"
                  : marginalAr > 0
                    ? `, ${ar(marginalAr)} efter prognosen`
                    : `, ${ar(marginalAr)} före prognosen`}
            </dd>
          </div>
          <div className="row">
            <dt>Frihetsmarginal i månadssparandet</dt>
            <dd>
              {r.marginal === null
                ? "Mer sparande ensamt räcker inte för målet"
                : r.marginal >= 0
                  ? `+${kr(r.marginal)} per månad`
                  : `−${kr(r.marginal)} per månad: så mycket saknas`}
              {harSparstopp(props.plan) ? <small>{SPARSTOPP_NOT}</small> : null}
            </dd>
          </div>
        </dl>
      </section>

      <section>
        <h3>Milstolpar</h3>
        {r.nyaMilstolpar.length > 0 ? (
          <p>
            Nådda sedan förra avstämningen:{" "}
            {r.nyaMilstolpar.map((id) => MILSTOLPE[id].namn.toLocaleLowerCase("sv")).join(", ")}.
          </p>
        ) : r.forraDatum ? (
          <p>Ingen ny milstolpe är nådd sedan förra avstämningen.</p>
        ) : null}
        {r.nastaMilstolpe ? (
          <p>
            Nästa: {MILSTOLPE[r.nastaMilstolpe.id].kvar(kr(r.nastaMilstolpe.saknas), r.malAr)}
            {MILSTOLPE[r.nastaMilstolpe.id].antagande
              ? `, ${MILSTOLPE[r.nastaMilstolpe.id].antagande ?? ""}`
              : ""}
            .
          </p>
        ) : (
          <p>Alla milstolpar är nådda.</p>
        )}
      </section>

      {r.svagast ? (
        <section>
          <h3>Det planen är känsligast för</h3>
          <p>
            Av de prövade händelserna är det den här som slår hårdast:{" "}
            {STRESSNAMN[r.svagast.id].toLocaleLowerCase("sv")}.{" "}
            {r.svagast.haller
              ? `Pengarna räcker ändå hela vägen, till ${String(r.svagast.tillAr)}.`
              : `Då är ${String(r.svagast.sistaAr)} det sista helt finansierade året, med underskott från ${String(r.svagast.sistaAr + 1)}.`}{" "}
            {r.svagast.tidigasteAr === null
              ? "Inget år att sluta arbeta håller med den händelsen."
              : `Tidigaste slutår med den händelsen inräknad är ${String(r.svagast.tidigasteAr)}.`}{" "}
            Det är en tänkt händelse, inte en prognos.
          </p>
        </section>
      ) : null}

      <footer>
        <p className="hint">
          Rapporten visar vad uträkningen ger för dina egna siffror vid två tillfällen. Den är inte
          rådgivning och säger inte vad du bör göra. Allt är i dagens penningvärde.
        </p>
        <p>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              window.print();
            }}
          >
            Skriv ut eller spara som PDF
          </button>
        </p>
      </footer>
    </article>
  );
}
