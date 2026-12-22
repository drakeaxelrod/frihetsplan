"use client";

import { DATA_YEARS } from "@frihetsplan/rules";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatDate, formatWholeKr } from "@/lib/format";
import {
  exportera,
  hamtaPlaner,
  importera,
  raderaAllt,
  raderaPlan,
  type SparadPlan,
} from "@/lib/lagring";
import { sammanfatta } from "@/lib/plan-summary";
import { DEFAULT_YEAR } from "@/lib/years";

function utfall(haller: boolean, tillAr: number, underskottAr: number | null): string {
  return haller ? `räcker till ${String(tillAr)}` : `tar slut ${String(underskottAr)}`;
}

function Planlista(props: { planer: readonly SparadPlan[]; onRadera: (id: string) => void }) {
  const regelAr = DEFAULT_YEAR;
  const rader = useMemo(
    () =>
      props.planer.map((plan) => {
        const nu = plan.data === null ? null : sammanfatta(plan.data, regelAr);
        // The same plan with the rules it was saved with, from the same start year, so that
        // only the rules differ.
        const forr =
          plan.data !== null && plan.regelAr < regelAr && Object.hasOwn(DATA_YEARS, plan.regelAr)
            ? sammanfatta(plan.data, plan.regelAr, regelAr)
            : null;
        return { plan, nu, forr };
      }),
    [props.planer, regelAr],
  );
  if (rader.length === 0) {
    return (
      <p className="empty">
        Du har inga sparade planer. Bygg en plan under <Link href="/plan/">Hela planen</Link> och
        spara den där.
      </p>
    );
  }
  return (
    <>
      <div className="table-scroll">
        <table>
          <caption>Med mellanantagandet om avkastning och reglerna för {regelAr}</caption>
          <thead>
            <tr>
              <th scope="col">Plan</th>
              <th scope="col">Pengarna</th>
              <th scope="col">Tidigaste år att sluta</th>
              <th scope="col">Skatt under hela planen</th>
              <th scope="col">Ändrad</th>
              <th scope="col">
                <span className="visually-hidden">Ta bort</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rader.map(({ plan, nu }) => (
              <tr key={plan.id}>
                <th scope="row">
                  <Link href={`/plan/?id=${plan.id}`}>{plan.namn}</Link>
                </th>
                <td>
                  {nu ? utfall(nu.haller, nu.tillAr, nu.forstaUnderskottAr) : "inte komplett"}
                </td>
                <td>{nu ? (nu.tidigasteAr ?? "inget") : "–"}</td>
                <td>{nu ? formatWholeKr(nu.summaSkatt) : "–"}</td>
                <td>{formatDate(plan.andrad.slice(0, 10))}</td>
                <td>
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      if (
                        window.confirm(`Ta bort planen "${plan.namn}"? Det går inte att ångra.`)
                      ) {
                        props.onRadera(plan.id);
                      }
                    }}
                  >
                    Ta bort
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rader
        .filter((r) => r.forr !== null && r.nu !== null)
        .map(({ plan, nu, forr }) => (
          <p className="assumption" key={plan.id}>
            <strong>{plan.namn}</strong> sparades med reglerna för {plan.regelAr}. Med de reglerna:
            pengarna {forr ? utfall(forr.haller, forr.tillAr, forr.forstaUnderskottAr) : ""},
            tidigaste år att sluta {forr?.tidigasteAr ?? "inget"}, skatt{" "}
            {formatWholeKr(forr?.summaSkatt ?? 0)}. Med reglerna för {regelAr}: pengarna{" "}
            {nu ? utfall(nu.haller, nu.tillAr, nu.forstaUnderskottAr) : ""}, tidigaste år att sluta{" "}
            {nu?.tidigasteAr ?? "inget"}, skatt {formatWholeKr(nu?.summaSkatt ?? 0)}. Öppna planen
            och spara den igen för att räkna vidare med de nya reglerna.
          </p>
        ))}
    </>
  );
}

/**
 * What is saved in this browser: the plans, and ways to take everything out as a file, put it
 * back from a file, and remove it (ADR 0023). There is no account and nothing on a server.
 */
export function MinaPlaner() {
  const [planer, setPlaner] = useState<readonly SparadPlan[] | null>(null);
  const [besked, setBesked] = useState<string | null>(null);
  const fil = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPlaner(hamtaPlaner());
    }, 0);
    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  const hamta = () => {
    const blob = new Blob([exportera()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "frihetsplan-mina-planer.json";
    a.click();
    URL.revokeObjectURL(url);
  };
  const lasIn = (text: string) => {
    if (
      (planer?.length ?? 0) > 0 &&
      !window.confirm(
        "Det som finns sparat i den här webbläsaren ersätts med innehållet i filen. Fortsätta?",
      )
    ) {
      return;
    }
    const antal = importera(text);
    setBesked(
      antal === null
        ? "Filen gick inte att läsa. Välj en fil som är hämtad härifrån."
        : `Klart: ${String(antal)} ${antal === 1 ? "plan" : "planer"} lästes in.`,
    );
    if (antal !== null) setPlaner(hamtaPlaner());
  };
  const taBortAllt = () => {
    if (
      !window.confirm(
        "Alla sparade planer och avstämningar tas bort från den här webbläsaren. Det går inte att ångra.",
      )
    ) {
      return;
    }
    raderaAllt();
    setPlaner([]);
    setBesked("Allt är borttaget.");
  };

  return (
    <>
      <p className="lead">
        Dina planer och avstämningar sparas i den här webbläsaren, på den här enheten. Inget skickas
        någonstans och det finns inget konto.
      </p>
      {planer === null ? (
        <p className="empty">Läser in.</p>
      ) : (
        <Planlista
          planer={planer}
          onRadera={(id) => {
            raderaPlan(id);
            setPlaner(hamtaPlaner());
          }}
        />
      )}

      <h2>Ta med dig planerna</h2>
      <p>
        Eftersom allt ligger i webbläsaren följer det inte med till en annan dator eller telefon,
        och det försvinner om du rensar webbläsarens data. Hämta en fil då och då som
        säkerhetskopia, och läs in den där du vill fortsätta.
      </p>
      <p className="actions">
        <button
          type="button"
          className="primary"
          onClick={hamta}
          disabled={(planer?.length ?? 0) === 0}
        >
          Hämta allt som en fil
        </button>
        <button
          type="button"
          className="link"
          onClick={() => {
            fil.current?.click();
          }}
        >
          Läs in från en fil
        </button>
        <input
          ref={fil}
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          aria-label="Fil med sparade planer"
          onChange={(event) => {
            const vald = event.target.files?.[0];
            event.target.value = "";
            if (vald) void vald.text().then(lasIn);
          }}
        />
      </p>
      {besked ? <p role="status">{besked}</p> : null}

      <h2>Ta bort allt</h2>
      <p>
        <button
          type="button"
          className="link"
          onClick={taBortAllt}
          disabled={(planer?.length ?? 0) === 0}
        >
          Ta bort alla sparade planer och avstämningar från den här webbläsaren
        </button>
      </p>
    </>
  );
}
