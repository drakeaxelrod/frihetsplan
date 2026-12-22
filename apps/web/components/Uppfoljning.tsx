"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode, type SyntheticEvent } from "react";
import { KronorField, SelectField } from "@/components/fields";
import { Frihetskurva } from "@/components/Frihetskurva";
import { ImporteraAvstamningar } from "@/components/ImporteraAvstamningar";
import { Malbildspanel, type Del } from "@/components/Malbildspanel";
import { Arshistorik, Uttagspanel } from "@/components/Uttagspanel";
import { ProgressChart } from "@/components/ProgressChart";
import { Rapport } from "@/components/Rapport";
import { EXEMPEL_AVSTAMNINGAR, EXEMPEL_PLANDATUM, exempelplan } from "@/lib/exempel";
import { formatDate, parseKronor } from "@/lib/format";
import {
  hamtaAvstamningar,
  hamtaPlaner,
  raderaAvstamning,
  sparaAvstamning,
  type SparadPlan,
} from "@/lib/lagring";
import type { PlanData } from "@/lib/plan";
import {
  faktisktSparandePerManad,
  hushallMedAvstamning,
  lage,
  planbana,
  summa,
  tidigastMedAvstamning,
  type Avstamning,
} from "@/lib/uppfoljning";
import { DEFAULT_YEAR } from "@/lib/years";

const kr = (n: number) => `${Math.round(n).toLocaleString("sv-SE")} kr`;
const tecken = (n: number) =>
  `${n >= 0 ? "+" : "−"}${Math.abs(Math.round(n)).toLocaleString("sv-SE")} kr`;

/** The dashboard for one plan and its check-ins. Also used with invented figures as a demo. */
/**
 * The change since the previous check-in as one strip: what was paid in and what the value did,
 * each as wide as its share of the movement. The totals before and after stand beside it, since
 * the change is small next to them.
 */
function Forandring(props: { insatt: number; varde: number; nu: number }) {
  const fore = props.nu - props.insatt - props.varde;
  const hel = Math.abs(props.insatt) + Math.abs(props.varde);
  if (hel === 0) return null;
  const del = (v: number) => `${String((Math.abs(v) / hel) * 100)}%`;
  return (
    <div className="change">
      <span className="change-end">
        <small>Förra avstämningen</small>
        {kr(fore)}
      </span>
      <span className="change-strip">
        <span className="in" style={{ width: del(props.insatt) }}>
          <small>Insatt</small>
          {tecken(props.insatt)}
        </span>
        <span
          className={props.varde < 0 ? "value down" : "value"}
          style={{ width: del(props.varde) }}
        >
          <small>Värdeförändring</small>
          {tecken(props.varde)}
        </span>
      </span>
      <span className="change-end">
        <small>Nu</small>
        {kr(props.nu)}
      </span>
    </div>
  );
}

const DELAR: readonly { id: Del; namn: string; text: string }[] = [
  { id: "oversikt", namn: "Översikt", text: "" },
  {
    id: "rapport",
    namn: "Rapport",
    text: "Vad som har ändrats sedan förra avstämningen, på en sida som går att skriva ut.",
  },
  {
    id: "mal",
    namn: "Mål",
    text: "Var du står i dag, vad som krävs för att sluta ett visst år, och milstolparna på vägen.",
  },
  {
    id: "scenarier",
    namn: "Scenarier",
    text: "Vad som flyttar året: mer sparande, andra utgifter, eller ett större köp.",
  },
  {
    id: "risk",
    namn: "Risk",
    text: "Vad planen tål: börsfall, lägre pension, högre utgifter, ett längre liv.",
  },
  {
    id: "uttag",
    namn: "Uttag",
    text: "Vad som tas från vilket konto varje år efter arbetslivet, och vad en annan ordning kostar i skatt.",
  },
  {
    id: "avstamningar",
    namn: "Avstämningar",
    text: "Det du har stämt av hittills, och nya avstämningar.",
  },
];

/**
 * The forecasts and the goal as years on one line: a point for each forecast, a mark for the
 * year in the plan. Years that coincide share a point.
 */
function Artal(props: { punkter: readonly { namn: string; ar: number }[]; mal: number | null }) {
  const grupper = [...new Set(props.punkter.map((p) => p.ar))]
    .sort((a, b) => a - b)
    .map((ar) => ({ ar, namn: props.punkter.filter((p) => p.ar === ar).map((p) => p.namn) }));
  const alla = [...grupper.map((g) => g.ar), ...(props.mal === null ? [] : [props.mal])];
  const [min, max] = [Math.min(...alla) - 1, Math.max(...alla) + 1];
  const plats = (ar: number) => `${String(((ar - min) / (max - min)) * 100)}%`;
  return (
    <div className="scale compact">
      <div
        className="scale-track"
        role="img"
        aria-label={`${grupper.map((g) => `${g.namn.join(" och ")}: ${String(g.ar)}`).join(". ")}.${props.mal === null ? "" : ` Ditt mål: ${String(props.mal)}.`}`}
      >
        {props.mal !== null ? (
          <span className="scale-mark" style={{ left: plats(props.mal) }}>
            <span>Ditt mål: {props.mal}</span>
          </span>
        ) : null}
        {grupper.map((g, i) => (
          <span
            key={g.ar}
            className={i % 2 === 1 ? "scale-point low" : "scale-point"}
            style={{ left: plats(g.ar) }}
          >
            <span>
              <strong>{g.ar}</strong>
              {g.namn.join(" · ")}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** What each section would do with the visitor's own figures. The plan itself is free. */
const EGEN: Record<Exclude<Del, "oversikt">, { text: string; knapp: string }> = {
  rapport: {
    text: "Med din egen sparade plan får du en rapport efter varje avstämning.",
    knapp: "Börja med min plan",
  },
  mal: {
    text: "Med din egen sparade plan ser du vad som krävs för det år du själv väljer.",
    knapp: "Räkna på mitt eget mål",
  },
  scenarier: {
    text: "Med din egen sparade plan jämför du dina egna alternativ.",
    knapp: "Jämför mina alternativ",
  },
  risk: {
    text: "Med din egen sparade plan ser du vad just den tål.",
    knapp: "Pröva min plan",
  },
  uttag: {
    text: "Med din egen sparade plan ser du dina uttag år för år.",
    knapp: "Räkna på mina uttag",
  },
  avstamningar: {
    text: "Med din egen sparade plan stämmer du av ditt eget sparande.",
    knapp: "Börja med min plan",
  },
};

function Tavla(props: {
  plan: PlanData;
  planensDatum: string;
  avstamningar: readonly Avstamning[];
  onRadera?: (id: string) => void;
  /** Shown between the chart and the details: the offer, for visitors. */
  efterDiagram?: ReactNode;
  /** The forms for adding check-ins, for a member. */
  verktyg?: ReactNode;
  /** True for the example with invented figures: each section then says what it is for. */
  exempel?: boolean;
}) {
  const regelAr = DEFAULT_YEAR;
  const [del, setDelState] = useState<Del>("oversikt");
  // The section is in the address (/uppfoljning/#mal), so that a link can open the one it
  // is about, and going back returns to the section one came from.
  const setDel = (id: Del) => {
    setDelState(id);
    window.history.replaceState(null, "", id === "oversikt" ? window.location.pathname : `#${id}`);
  };
  const visa = (id: Del) => {
    setDel(id);
    document.getElementById("tavla-delar")?.scrollIntoView({ block: "nearest" });
  };
  useEffect(() => {
    const las = (rulla: boolean) => {
      const id = window.location.hash.slice(1);
      if (!DELAR.some((d) => d.id === id)) return;
      setDelState(id as Del);
      if (rulla) {
        window.setTimeout(() => {
          document.getElementById("tavla-delar")?.scrollIntoView({ block: "start" });
        }, 60);
      }
    };
    const timer = window.setTimeout(() => {
      las(true);
    }, 0);
    const vidByte = () => {
      las(true);
    };
    window.addEventListener("hashchange", vidByte);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("hashchange", vidByte);
    };
  }, []);
  const bana = useMemo(
    () => planbana(props.plan, regelAr, Number(props.planensDatum.slice(0, 4))),
    [props.plan, regelAr, props.planensDatum],
  );
  const sorted = useMemo(
    () => [...props.avstamningar].sort((a, b) => a.datum.localeCompare(b.datum)),
    [props.avstamningar],
  );
  const senaste = sorted.at(-1);
  const nyttAr = useMemo(
    () => (senaste ? tidigastMedAvstamning(props.plan, regelAr, senaste) : null),
    [props.plan, regelAr, senaste],
  );
  if (bana === null) {
    return (
      <p className="empty">
        Planen är inte komplett, så den går inte att följa än. Öppna den under Hela planen och fyll
        i det som saknas.
      </p>
    );
  }
  const l = lage(bana, props.planensDatum, sorted);
  const planensHushall = hushallMedAvstamning(props.plan, regelAr, null);
  const malAr = planensHushall
    ? Math.max(
        planensHushall.startAr,
        ...planensHushall.personer
          .filter((p) => p.lonPerAr > 0)
          .map((p) => p.fodelsear + p.slutaJobbaAlder),
      )
    : null;
  const nuAr = nyttAr ?? bana.tidigasteAr;
  const flytt = nyttAr !== null && bana.tidigasteAr !== null ? nyttAr - bana.tidigasteAr : null;
  const faktiskt = faktisktSparandePerManad(sorted);
  const planerat = (hushallMedAvstamning(props.plan, regelAr, null)?.personer ?? []).reduce(
    (sum, p) => sum + p.sparandePerAr / 1200,
    0,
  );
  return (
    <>
      <div className="outcome">
        <p className="headline">
          {nyttAr ?? bana.tidigasteAr ?? "Inget år"}
          <span>Tidigaste möjliga slutår, med mellanantagandet.</span>
        </p>
        {nuAr !== null ? (
          <>
            <p className="outcome-line">
              {[
                !senaste
                  ? "Ingen avstämning än"
                  : flytt === null
                    ? null
                    : flytt === 0
                      ? "Samma år som din första prognos"
                      : `${String(Math.abs(flytt))} år ${flytt < 0 ? "tidigare" : "senare"} än din första prognos`,
                malAr === null
                  ? null
                  : malAr === nuAr
                    ? "Samma år som ditt mål"
                    : `${String(Math.abs(malAr - nuAr))} år ${malAr > nuAr ? "före" : "efter"} ditt mål`,
              ]
                .filter((x) => x !== null)
                .join(" · ")}
            </p>
            <Artal
              punkter={[
                { namn: "Aktuell prognos", ar: nuAr },
                ...(bana.tidigasteAr !== null && senaste
                  ? [{ namn: "Ursprunglig prognos", ar: bana.tidigasteAr }]
                  : []),
              ]}
              mal={malAr}
            />
          </>
        ) : null}
        <ul className="facts-row">
          <li>
            <strong>{l ? kr(l.nu) : kr(bana.start)}</strong>
            <span>
              {senaste ? `i planens konton ${formatDate(senaste.datum)}` : "planens startvärde"}
            </span>
          </li>
          <li>
            <strong>{l ? kr(Math.abs(l.skillnad)) : "–"}</strong>
            <span>
              {l
                ? `${l.skillnad >= 0 ? "före" : "efter"} planen, som räknade med ${kr(l.forvantat)}`
                : "mot planen, efter första avstämningen"}
            </span>
          </li>
          <li>
            <strong>{faktiskt === null ? "–" : `${kr(faktiskt)}/mån`}</strong>
            <span>
              {faktiskt === null
                ? `insatt i snitt. Planen räknar med ${kr(planerat)}/mån`
                : `insatt i snitt sedan första avstämningen. Planen: ${kr(planerat)}/mån`}
            </span>
          </li>
        </ul>
      </div>

      <div
        className="section-nav"
        id="tavla-delar"
        role="tablist"
        aria-label="Delar av uppföljningen"
      >
        {DELAR.map((d) => (
          <button
            key={d.id}
            type="button"
            role="tab"
            id={`del-${d.id}`}
            aria-selected={del === d.id}
            onClick={() => {
              setDel(d.id);
            }}
          >
            {d.namn}
          </button>
        ))}
      </div>

      <div hidden={del !== "oversikt"}>
        {props.verktyg && sorted.length === 0 ? (
          <div className="demo-note">
            <p>Du har inte stämt av mot planen än. Skriv in vad kontona är värda i dag.</p>
            <button
              type="button"
              className="primary"
              onClick={() => {
                visa("avstamningar");
              }}
            >
              Gör din första avstämning
            </button>
          </div>
        ) : null}
        <div className="panel">
          <h2>Ditt sparande mot planen</h2>
          {l?.sedanSist ? (
            <p className="chart-lead">
              <strong>{tecken(l.sedanSist.forandring)}</strong> sedan förra avstämningen
              {l.sedanSist.insatt === null
                ? "."
                : `, varav ${kr(l.sedanSist.insatt)} insatt och ${tecken(l.sedanSist.forandring - l.sedanSist.insatt)} i värdeförändring.`}
            </p>
          ) : null}
          {l?.sedanSist && l.sedanSist.insatt !== null ? (
            <Forandring
              insatt={l.sedanSist.insatt}
              varde={l.sedanSist.forandring - l.sedanSist.insatt}
              nu={l.nu}
            />
          ) : null}
          <ProgressChart bana={bana} planensDatum={props.planensDatum} avstamningar={sorted} />
          <p className="hint">
            Planens bana är räknad med reglerna för {regelAr} och i dagens penningvärde, från den
            dag planen sparades. Det grå fältet är spannet mellan de tre antagandena om avkastning,
            inte en sannolikhet. Tidigaste år räknas om med det du hade vid senaste avstämningen i
            stället för planens startvärden; allt annat i planen är oförändrat. Det här är en
            uträkning, inte ett råd.
          </p>
        </div>

        {props.efterDiagram}
      </div>

      <div hidden={del !== "scenarier"}>
        <Frihetskurva plan={props.plan} senaste={senaste ?? null} visas={del === "scenarier"} />
      </div>
      <Malbildspanel plan={props.plan} senaste={senaste ?? null} del={del} />
      {props.exempel && del !== "oversikt" ? (
        <div className="demo-note">
          <p>Det här är ett exempel med påhittade siffror. {EGEN[del].text}</p>
          <Link href="/plan/" className="button">
            {EGEN[del].knapp}
          </Link>
        </div>
      ) : null}
      <Uttagspanel plan={props.plan} senaste={senaste ?? null} visas={del === "uttag"} />
      <Rapport
        plan={props.plan}
        planensDatum={props.planensDatum}
        avstamningar={sorted}
        visas={del === "rapport"}
      />

      <div hidden={del !== "oversikt"}>
        <Arshistorik plan={props.plan} avstamningar={sorted} />
        <ul className="section-cards">
          {DELAR.filter((d) => d.text !== "").map((d) => (
            <li key={d.id}>
              <button
                type="button"
                onClick={() => {
                  visa(d.id);
                }}
              >
                <strong>{d.namn}</strong>
                <span>{d.text}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div hidden={del !== "avstamningar"}>
        {props.verktyg}
        {sorted.length === 0 && !props.verktyg ? (
          <p className="empty">Inga avstämningar än.</p>
        ) : null}
      </div>
      {del === "avstamningar" && sorted.length > 0 ? (
        <div className="panel" style={{ marginTop: "1.5rem" }}>
          <h2>Avstämningar</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Datum</th>
                  <th scope="col">ISK</th>
                  <th scope="col">Kapitalförsäkring</th>
                  <th scope="col">Vanligt konto</th>
                  <th scope="col">Summa</th>
                  <th scope="col">Insatt sedan sist</th>
                  {props.onRadera ? (
                    <th scope="col">
                      <span className="visually-hidden">Ta bort</span>
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {[...sorted].reverse().map((a) => (
                  <tr key={a.id}>
                    <th scope="row">{formatDate(a.datum)}</th>
                    <td>{kr(a.isk)}</td>
                    <td>{kr(a.kf)}</td>
                    <td>{kr(a.af)}</td>
                    <td>
                      <strong>{kr(summa(a))}</strong>
                    </td>
                    <td>{a.insatt === null ? "–" : kr(a.insatt)}</td>
                    {props.onRadera ? (
                      <td>
                        <button
                          type="button"
                          className="link"
                          onClick={() => {
                            props.onRadera?.(a.id);
                          }}
                        >
                          Ta bort
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </>
  );
}

function NyAvstamning(props: { planId: string; plan: PlanData; onSparad: () => void }) {
  const [datum, setDatum] = useState(() => new Date().toISOString().slice(0, 10));
  const [isk, setIsk] = useState("");
  const [kf, setKf] = useState("");
  const [af, setAf] = useState("");
  const [insatt, setInsatt] = useState("");
  const [besked, setBesked] = useState<string | null>(null);
  const [arbetar, setArbetar] = useState(false);

  const tal = (text: string) => (text.trim() === "" ? 0 : (parseKronor(text) ?? NaN) / 100);
  const spara = (event: SyntheticEvent) => {
    event.preventDefault();
    const [i, k, a] = [tal(isk), tal(kf), tal(af)];
    const ins = insatt.trim() === "" ? null : tal(insatt);
    if ([i, k, a, ins ?? 0].some(Number.isNaN) || !/^\d{4}-\d{2}-\d{2}$/.test(datum)) {
      setBesked("Skriv belopp i hela kronor och ett datum.");
      return;
    }
    setArbetar(true);
    setBesked(null);
    const svar = sparaAvstamning(props.planId, {
      datum,
      isk: i,
      kf: k,
      af: a,
      ovrigt: 0,
      insatt: ins,
      anteckning: null,
      // What the page is about to show for these balances, kept as it was on this day.
      prognos_ar: tidigastMedAvstamning(props.plan, DEFAULT_YEAR, {
        id: "",
        datum,
        isk: i,
        kf: k,
        af: a,
        ovrigt: 0,
        insatt: ins,
        anteckning: null,
        prognos_ar: null,
        prognos_regelar: null,
      }),
      prognos_regelar: DEFAULT_YEAR,
    });
    setArbetar(false);
    if (svar === "ok") {
      setIsk("");
      setKf("");
      setAf("");
      setInsatt("");
      props.onSparad();
      return;
    }
    setBesked(
      svar === "finns"
        ? "Det finns redan en avstämning för det datumet. Ta bort den först."
        : svar === "for_manga"
          ? "Avstämningen sparades inte. Det finns redan så många avstämningar som går att spara."
          : "Avstämningen sparades inte. Webbläsaren tillät inte att något sparas.",
    );
  };

  return (
    <form className="panel" onSubmit={spara} noValidate style={{ marginBottom: "1.5rem" }}>
      <h2>Stäm av sparandet</h2>
      <p className="hint" style={{ marginBottom: "1rem" }}>
        Skriv vad kontona är värda i dag. För ett hushåll: bådas konton tillsammans. Värdena hittar
        du hos din bank eller nätmäklare.
      </p>
      <div className="form-row">
        <div className="field">
          <label htmlFor="av-datum">Datum</label>
          <input
            id="av-datum"
            type="date"
            value={datum}
            onChange={(event) => {
              setDatum(event.target.value);
            }}
          />
        </div>
        <KronorField id="av-isk" label="ISK" value={isk} onChange={setIsk} />
        <KronorField id="av-kf" label="Kapitalförsäkring" value={kf} onChange={setKf} />
        <KronorField id="av-af" label="Vanligt konto" value={af} onChange={setAf} />
        <KronorField id="av-insatt" label="Insatt sedan sist" value={insatt} onChange={setInsatt} />
        <button type="submit" className="primary" disabled={arbetar}>
          Spara avstämningen
        </button>
      </div>
      {besked ? (
        <p className="error" role="alert" style={{ marginTop: "0.75rem" }}>
          {besked}
        </p>
      ) : null}
    </form>
  );
}

export function Uppfoljning() {
  // What is saved in this browser. Null until it has been read (never during prerendering).
  const [planer, setPlaner] = useState<readonly SparadPlan[] | null>(null);
  const [valdId, setValdId] = useState<string | null>(null);
  const [avstamningar, setAvstamningar] = useState<readonly Avstamning[] | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPlaner(hamtaPlaner());
    }, 0);
    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  const anvandbara = useMemo(() => (planer ?? []).filter((p) => p.data !== null), [planer]);
  const vald = anvandbara.find((p) => p.id === valdId) ?? anvandbara[0];
  const planId = vald?.id ?? null;
  useEffect(() => {
    if (planId === null) return;
    const timer = window.setTimeout(() => {
      setAvstamningar(hamtaAvstamningar(planId));
    }, 0);
    return () => {
      window.clearTimeout(timer);
    };
  }, [planId, version]);

  const demoplan = useMemo(() => exempelplan(), []);

  if (planer === null) return <p className="empty loading-page">Läser in.</p>;

  if (vald?.data == null) {
    return (
      <>
        <p className="demo-label">
          <span className="tag">Exempel med påhittade siffror</span>
          <Link href="/plan/">Bygg din egen plan</Link>
        </p>
        <Tavla
          plan={demoplan}
          planensDatum={EXEMPEL_PLANDATUM}
          avstamningar={EXEMPEL_AVSTAMNINGAR}
          exempel
          efterDiagram={
            <div className="demo-note">
              <p>
                Det här är ett exempel. Bygg en plan och spara den, så stämmer du av ditt eget
                sparande mot den här och ser hur ditt tidigaste år flyttar sig. Planen sparas i din
                webbläsare, inte hos oss.
              </p>
              <Link href="/plan/" className="button">
                Bygg din plan
              </Link>
            </div>
          }
        />
      </>
    );
  }

  return (
    <>
      {anvandbara.length > 1 ? (
        <div className="panel" style={{ marginBottom: "1.5rem" }}>
          <SelectField id="up-plan" label="Plan att följa" value={vald.id} onChange={setValdId}>
            {anvandbara.map((p) => (
              <option key={p.id} value={p.id}>
                {p.namn}
              </option>
            ))}
          </SelectField>
        </div>
      ) : null}
      {avstamningar === null ? (
        <p className="empty">Läser in.</p>
      ) : (
        <Tavla
          plan={vald.data}
          planensDatum={vald.skapad.slice(0, 10)}
          avstamningar={avstamningar}
          verktyg={
            <>
              <NyAvstamning
                planId={vald.id}
                plan={vald.data}
                onSparad={() => {
                  setVersion((v) => v + 1);
                }}
              />
              <ImporteraAvstamningar
                planId={vald.id}
                onSparad={() => {
                  setVersion((v) => v + 1);
                }}
              />
            </>
          }
          onRadera={(id) => {
            raderaAvstamning(id);
            setVersion((v) => v + 1);
          }}
        />
      )}
    </>
  );
}
