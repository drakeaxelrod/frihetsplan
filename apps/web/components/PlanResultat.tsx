"use client";

import { rateToString, type Rate } from "@frihetsplan/rules";
import {
  AKTIEAVKASTNING_SVERIGE,
  BLOCKLANGD,
  historiskaForlopp,
  projiceraHushall,
  tidigasteSlutaJobbaAr,
  type Historik,
  type Hushall,
} from "@frihetsplan/sim";
import { useEffect, useMemo, useRef, useState } from "react";
import { BalanceChart, BridgeChart, HistoryChart } from "@/components/BridgeChart";
import { Disclaimer } from "@/components/Disclaimer";
import { TraceView } from "@/components/TraceView";
import { RETURN_ASSUMPTIONS } from "@/lib/assumptions";
import { hushallChartRow } from "@/lib/chart-rows";
import { formatDate, formatKr, formatRate, formatWholeKr } from "@/lib/format";
import { VADOM, vadHanderOm, type Vadom } from "@/lib/malbild";
import {
  SENASTE_SLUTALDER,
  SPARSTOPP_NOT,
  type Sak,
  type TolkadPlan,
  type Utelamnat,
} from "@/lib/plan";

const ANTAL: Record<number, string> = { 1: "ett", 2: "två" };

/**
 * The earliest year under each return assumption as points on one scale of years (shown as
 * ages for one person), with the year typed in the plan as a mark. Assumptions that give the
 * same year share a point. The distances are years; they say nothing about likelihood.
 */
function Skala(props: {
  punkter: readonly { namn: string; ar: number | null }[];
  vald: number | null;
  fodelsear: number | null;
}) {
  const kanda = props.punkter.filter((p): p is { namn: string; ar: number } => p.ar !== null);
  const utan = props.punkter.filter((p) => p.ar === null).map((p) => p.namn);
  if (kanda.length === 0) return null;
  const grupper = [...new Set(kanda.map((p) => p.ar))]
    .sort((a, b) => a - b)
    .map((ar) => ({ ar, namn: kanda.filter((p) => p.ar === ar).map((p) => p.namn) }));
  const alla = [...grupper.map((g) => g.ar), ...(props.vald === null ? [] : [props.vald])];
  const [min, max] = [Math.min(...alla) - 1, Math.max(...alla) + 1];
  const plats = (ar: number) => `${String(((ar - min) / (max - min)) * 100)}%`;
  const visa = (ar: number) =>
    props.fodelsear === null ? String(ar) : `${String(ar - props.fodelsear)} år`;
  return (
    <div className="scale">
      <div
        className="scale-track"
        role="img"
        aria-label={`${grupper.map((g) => `${g.namn.join(" och ")}: ${visa(g.ar)}`).join(". ")}.${props.vald === null ? "" : ` I planen står ${visa(props.vald)}.`}`}
      >
        {props.vald !== null ? (
          <span className="scale-mark" style={{ left: plats(props.vald) }}>
            <span>I planen: {visa(props.vald)}</span>
          </span>
        ) : null}
        {grupper.map((g, i) => (
          <span
            key={g.ar}
            className={i % 2 === 1 ? "scale-point low" : "scale-point"}
            style={{ left: plats(g.ar) }}
          >
            <span>
              <strong>{visa(g.ar)}</strong>
              {g.namn.join(" · ")}
            </span>
          </span>
        ))}
      </div>
      {utan.length > 0 ? (
        <p className="scale-note">
          Inget år håller med: {utan.join(", ").toLocaleLowerCase("sv")}.
        </p>
      ) : null}
    </div>
  );
}

const INGEN: Record<Sak, string> = {
  lon: "Jag har ingen lön",
  sparande: "Jag sparar inget nu",
  kapital: "Jag har inget sparat än",
  allman: "Jag får ingen allmän pension",
  tjanstepension: "Jag har ingen tjänstepension",
};

const kr = (v: number) => v.toLocaleString("sv-SE");
const VADOMTEXT: Record<Vadom["id"], (flera: boolean) => string> = {
  sparar_mer: () => `sparar ${kr(VADOM.sparande)} kr mer per månad?`,
  lagre_utgifter: () => `har ${VADOM.utgifter} % lägre utgifter efter arbetslivet?`,
  lagre_avkastning: () => `får ${VADOM.avkastning} procentenhet lägre avkastning per år?`,
};

/** 1896, 1897, 1898, 1910 as "1896–1898, 1910". */
function arsintervall(years: readonly number[]): string {
  const parts: string[] = [];
  let start: number | null = null;
  let prev: number | null = null;
  for (const y of [...years, null]) {
    if (y !== null && prev !== null && y === prev + 1) {
      prev = y;
      continue;
    }
    if (start !== null && prev !== null) {
      parts.push(start === prev ? String(start) : `${String(start)}–${String(prev)}`);
    }
    start = y;
    prev = y;
  }
  return parts.join(", ");
}

export function PlanResultat(props: {
  plan: TolkadPlan;
  regelAr: number;
  /** What the calculation leaves out because fields are empty. */
  utelamnat: readonly Utelamnat[];
  /** Go to an input in the form by its id. */
  onGaTill: (falt: string) => void;
  /** Record that the user has none of something, so that it stops being "not filled in". */
  onIngen: (person: number, sak: Sak) => void;
}) {
  const { plan, regelAr } = props;
  const [selected, setSelected] = useState(0);
  const flera = plan.hushall.personer.length > 1;
  const labels = RETURN_ASSUMPTIONS.map((a) => a.label);

  const scenarier = useMemo(
    () =>
      plan.avkastning.map((realAvkastning) =>
        projiceraHushall({
          ...plan.hushall,
          realAvkastning,
          ...(plan.borsfall === null ? {} : { borsfall: plan.borsfall }),
        }),
      ),
    [plan],
  );

  const tidigast = useMemo(() => {
    // The search ignores the typed ages: everyone works until the year that is tried.
    const senast = Math.min(
      plan.hushall.tillAr,
      Math.max(...plan.hushall.personer.map((p) => p.fodelsear + SENASTE_SLUTALDER)),
    );
    if (senast < regelAr) return null;
    const sok = (realAvkastning: Rate, fall?: Rate) =>
      tidigasteSlutaJobbaAr(
        { ...plan.hushall, realAvkastning } satisfies Hushall,
        regelAr,
        senast,
        fall,
      );
    return {
      senast,
      utan: plan.avkastning.map((r) => sok(r)),
      medFall:
        plan.borsfall === null ? null : plan.avkastning.map((r) => sok(r, plan.borsfall?.andel)),
    };
  }, [plan, regelAr]);

  // Up to three hundred projections: worked out after the result is on the page, so that
  // typing in the form is not held up by it.
  const [historik, setHistorik] = useState<Historik | "for_lang" | "raknar" | null>(null);
  useEffect(() => {
    const [, mellanAvkastning] = plan.avkastning;
    const val = plan.historik;
    if (val === null) return;
    const start = window.setTimeout(() => {
      setHistorik("raknar");
    }, 0);
    const timer = window.setTimeout(() => {
      try {
        setHistorik(
          historiskaForlopp({ ...plan.hushall, realAvkastning: mellanAvkastning }, val).result,
        );
      } catch {
        // The plan is longer than the data, or a return minus the fee is -100 % or lower.
        setHistorik("for_lang");
      }
    }, 250);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(timer);
      setHistorik(null);
    };
  }, [plan]);

  // What a few changes would do, tried on a copy: the search is heavy, so it runs after the
  // result is on the page.
  const [vadom, setVadom] = useState<readonly Vadom[] | null>(null);
  useEffect(() => {
    const mellanAvkastning = plan.avkastning[1];
    const timer = window.setTimeout(() => {
      setVadom(vadHanderOm({ ...plan.hushall, realAvkastning: mellanAvkastning }));
    }, 60);
    return () => {
      window.clearTimeout(timer);
      setVadom(null);
    };
  }, [plan]);

  // A short line with the answer while the answer itself is scrolled out of view.
  const verdictRef = useRef<HTMLDivElement>(null);
  const [utomSynhall, setUtomSynhall] = useState(false);
  useEffect(() => {
    const element = verdictRef.current;
    if (element === null || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      setUtomSynhall(entries[0]?.isIntersecting === false);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  const mellan = scenarier[1];
  if (mellan === undefined) return null;
  const antalHaller = scenarier.filter((s) => s.result.haller).length;
  // Lasting changes in the spending, in the order they start.
  const andringar = [...(plan.hushall.utgiftsandringar ?? [])].sort((a, b) => a.franAr - b.franAr);
  // People whose saving stops at an age before the wage does.
  const sparstopp = plan.hushall.personer.filter((p) => p.sparaTillAlder !== undefined);
  // A forecast from minPension or Pensionsmyndigheten assumes earning until the withdrawal.
  const slutarForePension = plan.hushall.personer.some(
    (p) =>
      p.lonPerAr > 0 &&
      p.pensioner.some(
        (x) => x.namn !== "privat" && x.beloppPerAr > 0 && x.franAlder > p.slutaJobbaAlder,
      ),
  );
  // How much of the spending the pensions cover in the plan's last year, when nobody works.
  const sista = mellan.result.ar.at(-1);
  const tackning =
    sista && sista.utgifter > 0 && sista.personer.every((p) => !p.arbetar)
      ? {
          ar: sista.ar,
          racker: sista.underskott === 0,
          procent: Math.floor(
            (sista.personer.reduce((sum, p) => sum + p.inkomstEfterSkatt, 0) * 100) /
              sista.utgifter,
          ),
        }
      : null;
  const forsta = plan.hushall.personer[0];
  const slutAr = plan.hushall.personer.map((p) => p.fodelsear + p.slutaJobbaAlder);
  const fraga =
    !flera && forsta
      ? `Kan du sluta vid ${String(forsta.slutaJobbaAlder)} år, ${String(Math.max(regelAr, slutAr[0] ?? regelAr))}?`
      : `Kan ni sluta som planerat, ${slutAr.map((y) => String(Math.max(regelAr, y))).join(" och ")}?`;
  const arMedAlder = (ar: number | null): string => {
    if (ar === null) return `Inget år till och med ${String(tidigast?.senast ?? "")}`;
    return !flera && forsta ? `${String(ar)} · ${String(ar - forsta.fodelsear)} år` : String(ar);
  };
  const preliminar = props.utelamnat.length > 0;
  const tidigastMellan = tidigast?.utan[1] ?? null;
  const [tidigastGynnsam, tidigastForsiktig] = [
    tidigast?.utan[2] ?? null,
    tidigast?.utan[0] ?? null,
  ];
  const iAlder = (ar: number) =>
    !flera && forsta ? `${String(ar - forsta.fodelsear)} års ålder` : String(ar);
  const spann =
    tidigastGynnsam === null || tidigastForsiktig === null
      ? "Med försiktig avkastning håller inget år."
      : tidigastGynnsam === tidigastForsiktig
        ? "Samma år med alla tre antagandena."
        : `Beroende på avkastningen: mellan ${iAlder(tidigastGynnsam)} och ${iAlder(tidigastForsiktig)}.`;
  const flytt = (ar: number | null): string => {
    if (ar === null) return "Inget år håller";
    if (tidigastMellan === null) return `${String(ar)} i stället för inget år`;
    const d = ar - tidigastMellan;
    return d === 0
      ? `${String(ar)}, samma år`
      : `${String(ar)}, ${String(Math.abs(d))} år ${d < 0 ? "tidigare" : "senare"}`;
  };
  const index = Math.min(selected, mellan.result.ar.length - 1);
  const row = mellan.result.ar[index];
  const steg = mellan.trace[index];
  const personsteg = flera ? (steg?.steps ?? []) : steg === undefined ? [] : [steg];

  return (
    <section className="result" id="resultat" aria-live="polite">
      {utomSynhall && tidigastMellan !== null ? (
        <p className="result-bar">
          <span>
            Tidigast{" "}
            <strong>
              {!flera && forsta
                ? `${String(tidigastMellan - forsta.fodelsear)} år · ${String(tidigastMellan)}`
                : String(tidigastMellan)}
            </strong>{" "}
            · Mellanantagandet{preliminar ? " · preliminärt" : ""}
          </span>
          <a href="#resultat">Till resultatet</a>
        </p>
      ) : null}
      <p className="jump">
        <a href="#uppgifter">Ändra uppgifter</a>
      </p>
      <h2>Resultat</h2>
      <div className="verdict" ref={verdictRef}>
        <p className="verdict-figure">
          {tidigastMellan === null
            ? preliminar
              ? "Inte än"
              : "Inget år"
            : !flera && forsta
              ? `${String(tidigastMellan - forsta.fodelsear)} år`
              : String(tidigastMellan)}
        </p>
        <p className="verdict-label">
          {!flera && forsta
            ? "Tidigaste beräknade ålder att sluta arbeta"
            : "Tidigaste beräknade år att sluta arbeta"}
        </p>
        <p className="verdict-sub">
          {tidigastMellan === null
            ? preliminar
              ? "Med det som är ifyllt hittills håller inget år. Fyll i resten, så räknas året ut."
              : `Inget år till och med ${String(tidigast?.senast ?? "")} håller med mellanantagandet. ${spann}`
            : `${!flera && forsta ? `${String(tidigastMellan)} · ` : ""}Mellanantagandet${preliminar ? " · preliminärt, allt är inte ifyllt" : ""}`}
        </p>
        <Skala
          punkter={labels.map((label, i) => ({ namn: label, ar: tidigast?.utan[i] ?? null }))}
          vald={flera || !forsta ? null : Math.max(regelAr, slutAr[0] ?? regelAr)}
          fodelsear={!flera && forsta ? forsta.fodelsear : null}
        />
      </div>

      <h3 className="question">{fraga}</h3>
      <p className="answer">
        {antalHaller === scenarier.length
          ? `Ja. Pengarna räcker till ${String(plan.hushall.tillAr)} med alla tre antagandena om avkastning.`
          : antalHaller === 0
            ? preliminar
              ? "Det behövs några fler uppgifter för en rättvisande beräkning. Med det som är ifyllt hittills räcker pengarna inte."
              : "Nej. Pengarna tar slut i förtid med alla tre antagandena om avkastning."
            : `Pengarna räcker till ${String(plan.hushall.tillAr)} med ${ANTAL[antalHaller] ?? String(antalHaller)} av tre antaganden om avkastning.`}
        {plan.borsfall === null ? "" : ` Räknat med ett börsfall år ${String(plan.borsfall.ar)}.`}
      </p>

      {preliminar ? (
        <div className="notice">
          <strong>Just nu räknar planen utan det här</strong>
          <ul>
            {props.utelamnat.map((u) => (
              <li key={u.falt}>
                {u.text}{" "}
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    props.onGaTill(u.falt);
                  }}
                >
                  Fyll i
                </button>{" "}
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    props.onIngen(u.ingen.person, u.ingen.sak);
                  }}
                >
                  {INGEN[u.ingen.sak]}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <h3 className="question">Vad händer om {flera ? "ni" : "du"} …</h3>
      {vadom === null ? (
        <p className="empty">Räknar.</p>
      ) : (
        <dl className="rows whatif">
          {vadom.map((v) => (
            <div className="row" key={v.id}>
              <dt>{VADOMTEXT[v.id](flera)}</dt>
              <dd>
                {flytt(v.tidigasteAr)}
                {v.tidigasteAr !== null &&
                v.tidigasteAr === tidigastMellan &&
                v.merVidSlut !== 0 ? (
                  <small>
                    {formatWholeKr(Math.abs(v.merVidSlut))} {v.merVidSlut > 0 ? "mer" : "mindre"} på
                    kontona när lönen upphör {v.slutAr}, räknat i hela år
                  </small>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p className="assumption">
        Varje rad ändrar en sak i en kopia av planen, med mellanantagandet. Det{" "}
        {flera ? "ni" : "du"} har skrivit in ändras inte. Det visar vad som händer i uträkningen,
        inte vad {flera ? "ni" : "du"} bör göra.
        {sparstopp.length > 0 ? ` ${SPARSTOPP_NOT}` : ""}
      </p>

      <h3 className="question">
        När kan {flera ? "ni" : "du"} tidigast sluta om pengarna ska räcka till{" "}
        {plan.hushall.tillAr}?
      </h3>
      <div className="table-scroll">
        <table className="compare">
          <thead>
            <tr>
              <th scope="col">Avkastning</th>
              <th scope="col">Om {flera ? "ni" : "du"} slutar som planerat</th>
              <th scope="col">Tidigaste möjliga slutår</th>
              {tidigast?.medFall ? <th scope="col">Tidigast, med börsfall det året</th> : null}
            </tr>
          </thead>
          <tbody>
            {scenarier.map((s, i) => {
              const ar = tidigast?.utan[i] ?? null;
              const medFall = tidigast?.medFall?.[i] ?? null;
              return (
                <tr key={labels[i]}>
                  <th scope="row">{labels[i]}</th>
                  <td className={s.result.haller ? "ok" : "bad"}>
                    {s.result.haller
                      ? `Räcker till ${String(plan.hushall.tillAr)}`
                      : `Pengarna tar slut ${String(s.result.forstaUnderskottAr)}`}
                  </td>
                  <td>{arMedAlder(ar)}</td>
                  {tidigast?.medFall ? <td>{arMedAlder(medFall)}</td> : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="assumption">
        Beräknat i dagens penningvärde med {regelAr} års regler. De tre antagandena har inga
        sannolikheter: att pengarna räcker i två av tre betyder inte två chanser av tre. Tidigaste
        slutår räknas utan hänsyn till åldrarna i planen: {flera ? "ni båda arbetar" : "du arbetar"}{" "}
        fram till det år som prövas.
        {andringar.length > 0
          ? ` Utgifterna ändras under planen: ${andringar.map((x) => `${x.typ === "mindre" ? "minskar" : "ökar"} med ${formatWholeKr(Math.round(x.beloppPerAr / 12))} i månaden från ${String(x.franAr)}`).join(", ")}.`
          : ""}
        {sparstopp.length > 0
          ? ` Månadssparandet räknas till året före ${sparstopp.map((p) => `${String(p.sparaTillAlder)} års ålder (${String(p.fodelsear + (p.sparaTillAlder ?? 0))})`).join(" och ")}, också när ett annat slutår prövas.`
          : ""}
        {flera
          ? " Så länge ni båda arbetar sparar var och en det belopp som står i planen, fram till den ålder då sparandet upphör om en sådan är ifylld. Från det år den första slutar räknas hela hushållets inkomst efter skatt mot utgifterna, och det som blir över sparas. Det som saknas tas ur sparandet i proportion till hur mycket var och en har."
          : ""}
      </p>

      {slutarForePension ? (
        <p className="assumption">
          I planen slutar {flera ? "någon av er" : "du"} arbeta före en allmän pension eller
          tjänstepension som är ifylld. Den färdiga prognosen hos minPension, som också visas hos
          Pensionsmyndigheten, utgår från att du tjänar in pension med dagens lön fram till månaden
          före uttaget. Ett belopp som är hämtat därifrån kan därför vara högre än pensionen blir
          med den här planen. Planen räknar med beloppen som de är ifyllda.{" "}
          <a
            href="https://www.minpension.se/allt-om-pensioner/pensionsprognos/sa-beraknar-vi-din-pensionsprognos"
            rel="noopener noreferrer"
            target="_blank"
          >
            Så beräknar minPension prognosen
          </a>
          {" · "}
          <a
            href="https://www.pensionsmyndigheten.se/forsta-din-pension/hur-mycket-pension-far-jag/gor-din-pensionsprognos"
            rel="noopener noreferrer"
            target="_blank"
          >
            Pensionsmyndigheten om prognosen
          </a>
        </p>
      ) : null}
      {tackning ? (
        <p className="assumption">
          Sista året i planen, {tackning.ar}, täcker pensionerna efter skatt {tackning.procent} % av
          utgifterna.{" "}
          {tackning.procent >= 100
            ? ""
            : tackning.racker
              ? "Resten tas ur sparandet."
              : "Resten finns det då inget sparande kvar till."}
        </p>
      ) : null}

      <h3>Var pengarna kommer ifrån varje år ({labels[1]?.toLowerCase()} avkastning)</h3>
      <BridgeChart
        rows={mellan.result.ar.map(hushallChartRow)}
        selected={index}
        onSelect={setSelected}
      />
      {flera ? <p className="hint">Åldern under diagrammet är person 1.</p> : null}
      <div className="field year-picker">
        <label htmlFor="plan-year">Visa år: {row?.ar}</label>
        <input
          id="plan-year"
          type="range"
          min={0}
          max={mellan.result.ar.length - 1}
          step={1}
          value={index}
          onChange={(event) => {
            setSelected(Number(event.target.value));
          }}
        />
      </div>

      {row !== undefined ? (
        <>
          <h3>År {row.ar}</h3>
          {row.engangsbeloppIn > 0 || row.engangsbeloppUt > 0 ? (
            <dl className="rows">
              {row.engangsbeloppIn > 0 ? (
                <div className="row">
                  <dt>Engångsbelopp in. Det som inte går åt under året sätts in vid årets slut</dt>
                  <dd>{formatKr(row.engangsbeloppIn)}</dd>
                </div>
              ) : null}
              {row.engangsbeloppUt > 0 ? (
                <div className="row">
                  <dt>Engångsbelopp ut, utöver årets utgifter</dt>
                  <dd>{formatKr(row.engangsbeloppUt)}</dd>
                </div>
              ) : null}
              {row.engangsbeloppUrLon > 0 ? (
                <div className="row">
                  <dt>
                    Antas betalas ur lönen, eftersom årets sparande och kontona inte räckte. Planen
                    vet inte vad du gör av med medan du arbetar och antar att lönen har utrymme, som
                    mest lönen efter skatt minus sparandet.
                  </dt>
                  <dd>{formatKr(row.engangsbeloppUrLon)}</dd>
                </div>
              ) : null}
            </dl>
          ) : null}
          {row.personer.map((p, i) => (
            <dl className="rows" key={i}>
              {flera ? (
                <div className="row strong">
                  <dt>
                    Person {i + 1}, {p.alder} år
                  </dt>
                  <dd />
                </div>
              ) : null}
              <div className="row">
                <dt>{p.arbetar ? "Lön" : "Pension"} före skatt</dt>
                <dd>{formatKr(p.arbetar ? p.lon : p.pension)}</dd>
              </div>
              <div className="row">
                <dt>Skatt och avgifter</dt>
                <dd>− {formatKr(p.skatt)}</dd>
              </div>
              <div className="row">
                <dt>Skatt på sparandet</dt>
                <dd>− {formatKr(p.kapitalskatt)}</dd>
              </div>
              {p.skattereduktionKapital > 0 ? (
                <div className="row">
                  <dt>Skattereduktion för underskott av kapital</dt>
                  <dd>{formatKr(p.skattereduktionKapital)}</dd>
                </div>
              ) : null}
              <div className="row">
                <dt>Uttag ur sparandet, inklusive skatt på det</dt>
                <dd>{formatKr(p.uttag)}</dd>
              </div>
              <div className="row">
                <dt>Nytt sparande, efter skatten på sparandet</dt>
                <dd>{formatKr(p.insattning)}</dd>
              </div>
              <div className="row strong">
                <dt>Sparande vid årets slut</dt>
                <dd>{formatWholeKr(p.tillgangarVidAretsSlut)}</dd>
              </div>
            </dl>
          ))}
          {row.underskott > 0 ? (
            <p className="assumption">Det här året saknas {formatKr(row.underskott)}.</p>
          ) : null}
          <p className="hint">
            Skatten på sparandet betalas i första hand ur årets sparande, så det som sätts in är
            sparandet minus den skatten. Så länge alla arbetar räknas inte utgifterna: då gäller det
            sparande som står i planen, fram till den ålder då det upphör om en sådan är ifylld.
            Pension som blir över när utgifterna är betalda sparas.
          </p>
          {personsteg.map((s, i) => (
            <div key={i}>
              {flera ? <h4>Uträkningen för person {i + 1}</h4> : null}
              <TraceView trace={s.steps ?? []} year={regelAr} />
            </div>
          ))}
        </>
      ) : null}

      <h3>Sparandets värde med de tre antagandena</h3>
      <BalanceChart
        scenarios={scenarier.map((s, i) => ({
          label: labels[i] ?? "",
          rows: s.result.ar.map(hushallChartRow),
        }))}
      />
      <p className="hint">
        Det färgade fältet är spannet mellan de tre antagandena om avkastning. Det är inte ett
        sannolikhetsintervall.
      </p>

      {historik === null ? null : historik === "raknar" ? (
        <>
          <h3>Planen genom historien</h3>
          <p className="empty">Räknar.</p>
        </>
      ) : historik === "for_lang" ? (
        <>
          <h3>Planen genom historien</h3>
          <p className="assumption">
            Planen kan inte räknas igenom historien: den är längre än de år som finns, eller
            avgiften är för hög för något av åren.
          </p>
        </>
      ) : (
        <>
          <h3>Planen genom historien</h3>
          <p className="headline">
            {historik.antalSomHaller} av {historik.antal}
            <span>
              {historik.metod === "historisk"
                ? "historiska perioder där pengarna hade räckt hela planen"
                : historik.metod === "cirkular"
                  ? "förlopp där pengarna räcker hela planen, med varje år i historien som startår"
                  : "förlopp där pengarna räcker hela planen, byggda av slumpvisa block ur historien"}
            </span>
          </p>
          <HistoryChart
            years={mellan.result.ar.map((row) => ({
              ar: row.ar,
              alder: row.personer[0]?.alder ?? 0,
            }))}
            percentiler={historik.percentiler}
            forlopp={historik.forlopp}
            historiska={historik.metod === "historisk"}
          />
          {historik.antalSomHaller < historik.antal && historik.metod === "historisk" ? (
            <p className="assumption">
              Pengarna hade tagit slut om planen hade börjat{" "}
              {arsintervall(
                historik.forlopp.filter((f) => !f.haller).map((f) => f.historisktStartAr),
              )}
              .
            </p>
          ) : null}
          <p className="assumption">
            {historik.metod === "historisk"
              ? `Planen är räknad en gång för varje period om ${String(mellan.result.ar.length)} år mellan ${String(historik.dataFranAr)} och ${String(historik.dataTillAr)}.`
              : historik.metod === "cirkular"
                ? `Planen är räknad en gång med varje år mellan ${String(historik.dataFranAr)} och ${String(historik.dataTillAr)} som startår. När serien tar slut fortsätter den från ${String(historik.dataFranAr)}, så ett förlopp som passerar skarven är en följd av år som aldrig har inträffat.`
                : `Planen är räknad ${String(historik.antal)} gånger. Varje förlopp är byggt av block om ${String(BLOCKLANGD)} år i följd, dragna slumpvis ur åren ${String(historik.dataFranAr)} till ${String(historik.dataTillAr)}. Inom ett block följer åren på varandra som de gjorde, utom i ett block som börjar under dataseriens sista år: det fortsätter från ${String(historik.dataFranAr)}. Ordningen mellan blocken är påhittad. Samma plan ger samma dragningar varje gång, men med andra dragningar hade antalet blivit ungefär fem procentenheter högre eller lägre.`}{" "}
            {plan.historik === null ? null : (
              <>
                {formatRate(rateToString(plan.historik.aktieandel))} av sparandet följer
                Stockholmsbörsens avkastning efter inflation, med utdelningar, år för år. Resten
                växer med {formatRate(rateToString(plan.historik.ovrigRealAvkastning))} per år.{" "}
              </>
            )}
            Diagrammet visar sparandets värde i varje{" "}
            {historik.metod === "historisk" ? "period" : "förlopp"} som en tunn linje. I en tiondel
            av dem är det lägre än bandets undre kant och i en tiondel högre än den övre; linjer som
            går över diagrammets kant fortsätter uppåt.{" "}
            {historik.metod === "block"
              ? "Andelen som håller säger hur planen klarar svensk börshistoria i omkastad ordning. Den är inte sannolikheten för något."
              : historik.metod === "cirkular"
                ? "Förloppen överlappar varandra, och de som passerar skarven har aldrig inträffat, så antalet är inte en sannolikhet."
                : "Perioderna överlappar varandra, så antalet är inte en sannolikhet."}{" "}
            Uppgifterna gäller bara svenska aktier och slutar {historik.dataTillAr}. Historien säger
            inte hur framtiden blir. Ett börsfall som du har skrivit in ovan är inte med här. Källa:{" "}
            {AKTIEAVKASTNING_SVERIGE.source.title} (
            <a href={AKTIEAVKASTNING_SVERIGE.source.url} rel="noopener noreferrer">
              fil hos Riksbanken
            </a>
            , läst {formatDate(AKTIEAVKASTNING_SVERIGE.source.readOn)}), egna beräkningar.
          </p>
        </>
      )}

      <h3>Skatt under hela planen ({labels[1]?.toLowerCase()} avkastning)</h3>
      <dl className="rows">
        <div className="row">
          <dt>Skatt på inkomster och sparande, alla år</dt>
          <dd>{formatWholeKr(mellan.result.summaSkatt)}</dd>
        </div>
        {mellan.result.latentSkattVidPlanensSlut > 0 ? (
          <div className="row">
            <dt>Skatt som återstår på vinst i vanligt konto vid planens slut</dt>
            <dd>{formatWholeKr(mellan.result.latentSkattVidPlanensSlut)}</dd>
          </div>
        ) : null}
      </dl>
      <Disclaimer />
    </section>
  );
}
