"use client";

import Link from "next/link";
import { planFranHash, planTillHash } from "@/lib/dela";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { PlanForm } from "@/components/PlanForm";
import { PlanResultat } from "@/components/PlanResultat";
import { hamtaPlaner, sparaPlan } from "@/lib/lagring";
import { lasPlan, tolka, tomPlan, utan, utelamnat, type PlanData } from "@/lib/plan";
import { DEFAULT_YEAR } from "@/lib/years";

type Sparlage =
  { lage: "vila" } | { lage: "sparar" } | { lage: "sparad" } | { lage: "fel"; text: string };

const FEL: Record<string, string> = {
  for_manga:
    "Planen sparades inte. Du har redan så många planer som går att spara. Ta bort en först.",
  fel: "Planen sparades inte. Webbläsaren tillät inte att något sparas, till exempel i privat läge.",
};

/** The draft lives in this tab only (session storage): gone when the tab is closed. */
const UTKAST = "frihetsplan.utkast";

function lasUtkast(): PlanData | null {
  try {
    const raw = window.sessionStorage.getItem(UTKAST);
    return raw === null ? null : lasPlan(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** The input a missing-field message is about. */
function faltFor(text: string): string {
  const person = /person (\d)/.exec(text)?.[1] ?? "1";
  const p = `plan-p${person}`;
  if (text.includes("ändring av utgifterna")) return "plan-utgifter";
  if (text.startsWith("födelseår")) return `${p}-born`;
  if (text.startsWith("ålder att sluta spara")) return `${p}-spartill`;
  if (text.startsWith("ålder att sluta")) return `${p}-sluta`;
  if (text.startsWith("lön")) return `${p}-lon`;
  if (text.startsWith("sparande")) return `${p}-spar`;
  if (text.startsWith("sparat kapital")) return `${p}-isk`;
  if (text.startsWith("pension")) return "plan-pensioner";
  if (text.startsWith("utgifter")) return "plan-utgifter";
  if (text.startsWith("kommun")) return "plan-kommun";
  if (text.startsWith("avgift")) return "plan-avgift";
  if (text.startsWith("avkastning på")) return "plan-ovrigt";
  if (text.startsWith("avkastning")) return "plan-r0";
  if (text.startsWith("börsfall")) return "plan-fall";
  if (text.startsWith("andel aktier")) return "plan-aktier";
  return "plan-horisont";
}

/** Opens whatever is folded around the input, scrolls it into view and puts the cursor there. */
function gaTill(falt: string): void {
  const element = document.getElementById(falt);
  if (element === null) return;
  for (
    let node = element.closest("details");
    node;
    node = node.parentElement?.closest("details") ?? null
  ) {
    node.open = true;
  }
  element.scrollIntoView({ block: "center", behavior: "smooth" });
  const input = element.matches("input, select") ? element : element.querySelector("input, select");
  if (input instanceof HTMLElement) input.focus({ preventScroll: true });
}

export function PlanSida() {
  const regelAr = DEFAULT_YEAR;
  const [plan, setPlan] = useState<PlanData>(tomPlan);
  const [harUtkast, setHarUtkast] = useState(false);
  const [franLank, setFranLank] = useState(false);
  const [lank, setLank] = useState<"vila" | "kopierad" | "fel">("vila");
  const [namn, setNamn] = useState("");
  const [id, setId] = useState<string | null>(null);
  const [sparadMedAr, setSparadMedAr] = useState<number | null>(null);
  const [spar, setSpar] = useState<Sparlage>({ lage: "vila" });
  const deferred = useDeferredValue(plan);
  const tolkning = useMemo(() => tolka(deferred, regelAr), [deferred, regelAr]);
  const saknasInfo = useMemo(() => utelamnat(deferred), [deferred]);

  // Bring back the draft of this tab, unless a saved plan is being opened. A plan that came
  // in a link goes first: it becomes the draft, and the figures are taken out of the address.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("id")) return;
    const delad = planFranHash(window.location.hash);
    const utkast = delad ?? lasUtkast();
    if (utkast === null) return;
    const timer = window.setTimeout(() => {
      setPlan(utkast);
      setHarUtkast(true);
      if (delad === null) return;
      setFranLank(true);
      window.history.replaceState(null, "", window.location.pathname);
      try {
        window.sessionStorage.setItem(UTKAST, JSON.stringify(delad));
      } catch {
        // Storage is blocked: the plan lasts until the page is left.
      }
    }, 0);
    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  const andra = (next: PlanData) => {
    setPlan(next);
    setHarUtkast(true);
    setLank("vila");
    try {
      window.sessionStorage.setItem(UTKAST, JSON.stringify(next));
    } catch {
      // Storage is blocked: the draft lasts until the page is left.
    }
  };
  const kopieraLank = () => {
    const adress = `${window.location.origin}${window.location.pathname}${planTillHash(plan)}`;
    navigator.clipboard.writeText(adress).then(
      () => {
        setLank("kopierad");
      },
      () => {
        setLank("fel");
      },
    );
  };
  const rensa = () => {
    setFranLank(false);
    try {
      window.sessionStorage.removeItem(UTKAST);
    } catch {
      // Nothing was stored.
    }
    setPlan(tomPlan());
    setHarUtkast(false);
    setId(null);
    setNamn("");
    setSparadMedAr(null);
    window.history.replaceState(null, "", window.location.pathname);
  };

  // Open the saved plan named in the address.
  useEffect(() => {
    const onskad = new URLSearchParams(window.location.search).get("id");
    if (onskad === null) return;
    const hittad = hamtaPlaner().find((p) => p.id === onskad);
    if (hittad?.data == null) return;
    const data = hittad.data;
    const timer = window.setTimeout(() => {
      setPlan(data);
      setNamn(hittad.namn);
      setId(hittad.id);
      setSparadMedAr(hittad.regelAr);
    }, 0);
    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  const spara = (somNy: boolean) => {
    const svar = sparaPlan(plan, namn, regelAr, somNy ? null : id);
    if (!svar.ok) {
      setSpar({ lage: "fel", text: FEL[svar.fel] ?? "" });
      return;
    }
    setId(svar.id);
    setSparadMedAr(regelAr);
    setSpar({ lage: "sparad" });
    window.history.replaceState(null, "", `?id=${svar.id}`);
  };

  return (
    <>
      {harUtkast || id !== null ? (
        <div className="savebar">
          {
            <div className="row-inline">
              <div className="field">
                <label htmlFor="plan-namn">Planens namn</label>
                <input
                  id="plan-namn"
                  maxLength={80}
                  value={namn}
                  onChange={(event) => {
                    setNamn(event.target.value);
                    setSpar({ lage: "vila" });
                  }}
                />
              </div>
              <button
                type="button"
                className="primary"
                disabled={namn.trim() === "" || spar.lage === "sparar"}
                onClick={() => {
                  spara(false);
                }}
              >
                {id === null ? "Spara planen" : "Spara ändringarna"}
              </button>
              {id !== null ? (
                <button
                  type="button"
                  className="link"
                  disabled={namn.trim() === "" || spar.lage === "sparar"}
                  onClick={() => {
                    spara(true);
                  }}
                >
                  Spara som en ny plan
                </button>
              ) : null}
              <button
                type="button"
                className="link"
                onClick={() => {
                  window.print();
                }}
              >
                Skriv ut eller spara som pdf
              </button>
            </div>
          }
          <p role="status">
            {spar.lage === "sparad" ? (
              <>
                Planen är sparad i den här webbläsaren.{" "}
                <Link href="/mina-planer/">Mina planer</Link>
              </>
            ) : null}
            {spar.lage === "fel" ? spar.text : null}
            {spar.lage === "vila" && sparadMedAr !== null && sparadMedAr < regelAr
              ? `Planen sparades med reglerna för ${String(sparadMedAr)}. Här räknas den med reglerna för ${String(regelAr)}. Spara den för att behålla det.`
              : null}
          </p>
        </div>
      ) : null}
      {harUtkast ? (
        <p className="draft-note">
          Det du fyller i finns kvar i den här fliken om du tittar på andra sidor, och försvinner
          när du stänger fliken om du inte sparar planen. Inget skickas någonstans.{" "}
          <button type="button" className="link" onClick={rensa}>
            Rensa utkastet
          </button>
        </p>
      ) : null}
      {franLank ? (
        <p className="draft-note">
          Planen kom i en länk och finns nu som utkast i den här fliken. Ändringar du gör här ändrar
          inte länken.
        </p>
      ) : null}
      {harUtkast ? (
        <p className="draft-note" aria-live="polite">
          <button type="button" className="link" onClick={kopieraLank}>
            Kopiera en länk till planen
          </button>{" "}
          {lank === "kopierad"
            ? "Länken är kopierad. Den innehåller alla siffror i planen, och den som får länken ser dem."
            : lank === "fel"
              ? "Länken gick inte att kopiera i den här webbläsaren."
              : "Länken innehåller alla siffror i planen. Den öppnar planen i en annan webbläsare, och siffrorna skickas inte till oss."}
        </p>
      ) : null}
      <p className="jump">
        <a href="#resultat">Till resultatet</a>
      </p>
      <div
        className={deferred === plan ? "calculator" : "calculator stale"}
        aria-busy={deferred !== plan}
      >
        <PlanForm regelAr={regelAr} plan={plan} onChange={andra} />
        {tolkning.ok ? (
          <PlanResultat
            plan={tolkning.plan}
            regelAr={regelAr}
            utelamnat={saknasInfo}
            onGaTill={gaTill}
            onIngen={(person, sak) => {
              andra(utan(plan, person, sak));
            }}
          />
        ) : (
          <section className="result" id="resultat" aria-live="polite">
            <h2>Resultat</h2>
            <p className="empty">Fyll i det här så räknas planen ut:</p>
            <ul className="missing">
              {tolkning.saknas.map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      gaTill(faltFor(s));
                    }}
                  >
                    {s.charAt(0).toLocaleUpperCase("sv") + s.slice(1)}
                  </button>
                </li>
              ))}
            </ul>
            <p className="hint">
              Pensioner och fler konton kan du lägga till efteråt. Resultatet säger vad som inte är
              med.
            </p>
          </section>
        )}
      </div>
    </>
  );
}
