"use client";

import type { Konto } from "@frihetsplan/sim";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PlanData } from "@/lib/plan";
import { hushallMedAvstamning, tidigastMedAvstamning, type Avstamning } from "@/lib/uppfoljning";
import {
  kontoslag,
  ordningsjamforelse,
  uttagsplan,
  type Ordningsutfall,
  type Uttagsar,
} from "@/lib/uttag";
import { formatDate } from "@/lib/format";
import { DEFAULT_YEAR } from "@/lib/years";

const kr = (ore: number) => `${Math.round(ore / 100).toLocaleString("sv-SE")} kr`;
const KONTO: Record<Konto, string> = {
  isk: "ISK",
  kf: "Kapitalförsäkring",
  af: "Vanligt konto",
};

/**
 * The withdrawal plan: year by year what comes from where after the wage stops, and
 * what the same plan costs in tax with the accounts used in another order.
 */
export function Uttagspanel(props: { plan: PlanData; senaste: Avstamning | null; visas: boolean }) {
  const regelAr = DEFAULT_YEAR;
  const hushall = useMemo(
    () => hushallMedAvstamning(props.plan, regelAr, props.senaste),
    [props.plan, regelAr, props.senaste],
  );
  const [rader, setRader] = useState<readonly Uttagsar[] | null>(null);
  const [ordningar, setOrdningar] = useState<readonly Ordningsutfall[] | null>(null);
  const [alla, setAlla] = useState(false);
  // Worked out the first time the section is opened.
  useEffect(() => {
    if (hushall === null || !props.visas) return;
    let aktuell = true;
    const timer = window.setTimeout(() => {
      if (!aktuell) return;
      setRader(uttagsplan(hushall));
      setOrdningar(ordningsjamforelse(hushall));
    }, 60);
    return () => {
      aktuell = false;
      window.clearTimeout(timer);
    };
  }, [hushall, props.visas]);

  if (hushall === null) return null;
  const slag = kontoslag(hushall);
  const visade = rader === null ? [] : alla ? rader : rader.slice(0, 12);
  const tomt = (r: Uttagsar, i: number): string[] => {
    const fore = rader?.[i - 1];
    if (!fore) return [];
    return slag.filter((k) => fore[k] > 0 && r[k] === 0).map((k) => `${KONTO[k]} är tomt`);
  };
  return (
    <div hidden={!props.visas}>
      <div className="panel" style={{ marginTop: "1.5rem" }}>
        <h2>Uttagsplan, år för år</h2>
        {rader === null ? (
          <p className="empty">Räknar.</p>
        ) : rader.length === 0 ? (
          <p className="empty">Alla i planen arbetar hela vägen, så inget tas ut.</p>
        ) : (
          <>
            <div className="table-scroll">
              <table className="years">
                <thead>
                  <tr>
                    <th scope="col">År</th>
                    <th scope="col">Ålder</th>
                    <th scope="col">Lön och pension före skatt</th>
                    <th scope="col">Skatt på inkomsten</th>
                    <th scope="col">Tas ur sparandet</th>
                    <th scope="col">Skatt på sparandet</th>
                    {slag.map((k) => (
                      <th scope="col" key={k}>
                        {KONTO[k]} vid årets slut
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visade.map((r, i) => (
                    <tr key={r.ar} className={r.underskott > 0 ? "bad" : undefined}>
                      <th scope="row">{r.ar}</th>
                      <td>{r.alder}</td>
                      <td>{kr(r.inkomst)}</td>
                      <td>{kr(r.inkomstskatt)}</td>
                      <td>
                        {kr(r.uttag)}
                        {r.underskott > 0 ? <small> Saknas: {kr(r.underskott)}</small> : null}
                      </td>
                      <td>{kr(r.kapitalskatt)}</td>
                      {slag.map((k) => (
                        <td key={k}>
                          {kr(r[k])}
                          {tomt(r, i).includes(`${KONTO[k]} är tomt`) ? <small> Tomt</small> : null}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rader.length > 12 ? (
              <p>
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    setAlla(!alla);
                  }}
                >
                  {alla ? "Visa de första tolv åren" : `Visa alla ${String(rader.length)} år`}
                </button>
              </p>
            ) : null}
          </>
        )}
        <p className="hint">
          Från det år den första i planen slutar arbeta, med mellanantagandet och i dagens
          penningvärde. Kontona används i den ordning som står i planen. Det som tas ur sparandet
          täcker det som saknas för utgifterna och skatten på sparandet.
        </p>
      </div>

      <div className="panel" style={{ marginTop: "1.5rem" }}>
        <h2>Samma plan, kontona i en annan ordning</h2>
        {ordningar === null ? (
          <p className="empty">Räknar.</p>
        ) : ordningar.length === 0 ? (
          <p>
            Planen har bara ett slags konto ({slag.map((k) => KONTO[k]).join(", ")}), så det finns
            ingen ordning att jämföra. Har du också en kapitalförsäkring eller fonder på ett vanligt
            konto lägger du in dem i planen under Fler konton och antaganden.
          </p>
        ) : (
          <div className="table-scroll">
            <table className="compare">
              <thead>
                <tr>
                  <th scope="col">Ordning</th>
                  <th scope="col">Utfall</th>
                  <th scope="col">Skatt under hela planen</th>
                  <th scope="col">Kvar sista året</th>
                  <th scope="col">Obetald skatt på vinst som finns kvar</th>
                </tr>
              </thead>
              <tbody>
                {ordningar.map((o) => (
                  <tr key={o.ordning.join(",")}>
                    <th scope="row">
                      {o.ordning.map((k) => KONTO[k]).join(", sedan ")}
                      {o.planens ? <small> Planens ordning</small> : null}
                    </th>
                    <td className={o.haller ? "ok" : "bad"}>
                      {o.haller
                        ? "Räcker hela vägen"
                        : `Pengarna tar slut ${String(o.forstaUnderskottAr)}`}
                    </td>
                    <td>{kr(o.summaSkatt)}</td>
                    <td>{kr(o.kvarVidSlut)}</td>
                    <td>{kr(o.latentSkatt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="hint">
          Allt annat i planen är lika. Tabellen visar vad uträkningen ger för varje ordning; den
          säger inte vilken du bör välja. Skatten beror också på sådant som planen inte känner till,
          till exempel förluster att kvitta mot och framtida regler. Pensionernas startåldrar
          jämförs inte här: beloppet ändras med åldern, och det nya beloppet finns bara i din egen
          prognos.
        </p>
      </div>
    </div>
  );
}

/**
 * How the earliest year has moved: the year worked out from what the accounts held at each
 * check-in, with today's plan and rules.
 */
export function Arshistorik(props: { plan: PlanData; avstamningar: readonly Avstamning[] }) {
  const regelAr = DEFAULT_YEAR;
  const senaste = useMemo(
    () => [...props.avstamningar].sort((a, b) => a.datum.localeCompare(b.datum)).slice(-12),
    [props.avstamningar],
  );
  const [ar, setAr] = useState<readonly (number | null)[] | null>(null);
  // Each check-in takes a search of its own: they are worked out when the panel comes into
  // view, not when the page loads.
  const panel = useRef<HTMLDivElement>(null);
  const [synlig, setSynlig] = useState(false);
  useEffect(() => {
    const node = panel.current;
    if (node === null || synlig) return;
    if (typeof IntersectionObserver === "undefined") {
      const timer = window.setTimeout(() => {
        setSynlig(true);
      }, 0);
      return () => {
        window.clearTimeout(timer);
      };
    }
    const observer = new IntersectionObserver(
      (poster) => {
        if (poster.some((p) => p.isIntersecting)) setSynlig(true);
      },
      { rootMargin: "200px" },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, [synlig, senaste.length]);
  useEffect(() => {
    if (senaste.length < 2 || !synlig) return;
    let aktuell = true;
    let timer = 0;
    // One check-in at a time, so that the page answers to a click in between.
    const resultat: (number | null)[] = [];
    const nasta = () => {
      if (!aktuell) return;
      const a = senaste[resultat.length];
      if (a === undefined) {
        setAr(resultat);
        return;
      }
      resultat.push(tidigastMedAvstamning(props.plan, regelAr, a));
      timer = window.setTimeout(nasta, 30);
    };
    timer = window.setTimeout(nasta, 200);
    return () => {
      aktuell = false;
      window.clearTimeout(timer);
      setAr(null);
    };
  }, [props.plan, regelAr, senaste, synlig]);

  if (senaste.length < 2) return null;
  const kanda = (ar ?? []).filter((y): y is number => y !== null);
  const [min, max] = [Math.min(...kanda), Math.max(...kanda)];
  return (
    <div className="panel" style={{ marginTop: "1.5rem", minHeight: "16rem" }} ref={panel}>
      <h2>Så har ditt tidigaste år flyttat sig</h2>
      {ar === null ? (
        <p className="empty">{synlig ? "Räknar." : ""}</p>
      ) : (
        <ol className="year-history">
          {senaste.map((a, i) => {
            const y = ar[i] ?? null;
            const fore = i === 0 ? null : (ar[i - 1] ?? null);
            const d = y !== null && fore !== null ? y - fore : 0;
            // Earlier years stand higher.
            const hojd = y === null || max === min ? 50 : 20 + ((max - y) / (max - min)) * 80;
            return (
              <li key={a.id}>
                <span className="bar" style={{ height: `${String(hojd)}%` }} aria-hidden="true" />
                <strong>{y ?? "Inget år"}</strong>
                <small>
                  {d === 0 ? "" : d < 0 ? `${String(-d)} år tidigare` : `${String(d)} år senare`}
                </small>
                <span className="date">{formatDate(a.datum)}</span>
                {a.prognos_ar !== null && a.prognos_ar !== y ? (
                  <span className="date">
                    då visades {a.prognos_ar}
                    {a.prognos_regelar !== null && a.prognos_regelar !== regelAr
                      ? `, regler ${String(a.prognos_regelar)}`
                      : ""}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}
      <p className="hint">
        Tidigaste år att sluta arbeta, räknat med det kontona innehöll vid varje avstämning. Alla är
        räknade med planen som den ser ut nu och med reglerna för {regelAr}, så raden visar vad
        sparandet har gjort. Vad sidan visade den dagen sparas med varje ny avstämning och står
        under datumet när det skiljer sig.
      </p>
    </div>
  );
}
