"use client";

import { useMemo, useState } from "react";
import { formatDate } from "@/lib/format";
import { tolkaImport } from "@/lib/importera";
import { sparaAvstamning } from "@/lib/lagring";

const kr = (v: number) => `${Math.round(v).toLocaleString("sv-SE")} kr`;

/**
 * Several check-ins at once, from pasted text or a CSV file. The rows are shown before anything
 * is saved, and a row that cannot be read is named with its line.
 */
export function ImporteraAvstamningar(props: { planId: string; onSparad: () => void }) {
  const [text, setText] = useState("");
  const [arbetar, setArbetar] = useState(false);
  const [besked, setBesked] = useState<string | null>(null);
  const tolkat = useMemo(() => tolkaImport(text), [text]);

  const spara = () => {
    setArbetar(true);
    setBesked(null);
    let sparade = 0;
    let fanns = 0;
    let fel = 0;
    for (const rad of tolkat.rader) {
      const svar = sparaAvstamning(props.planId, rad);
      if (svar === "ok") sparade += 1;
      else if (svar === "finns") fanns += 1;
      else fel += 1;
    }
    setArbetar(false);
    const delar = [`${String(sparade)} sparade`];
    if (fanns > 0) delar.push(`${String(fanns)} fanns redan och lämnades orörda`);
    if (fel > 0) delar.push(`${String(fel)} gick inte att spara`);
    setBesked(`Klart: ${delar.join(", ")}.`);
    if (sparade > 0) {
      setText("");
      props.onSparad();
    }
  };

  return (
    <details className="more" style={{ marginBottom: "1.5rem" }}>
      <summary>Lägg in flera avstämningar på en gång</summary>
      <p className="hint">
        Klistra in rader från ett kalkylark eller välj en CSV-fil. En rad per datum, med kolumnerna
        i den här ordningen: datum, ISK, kapitalförsäkring, aktie- och fondkonto, insatt sedan förra
        raden. Bara datum och ett konto behövs. Har första raden rubriker (Datum, ISK, KF, AF,
        Insatt) följs de i stället. Inget skickas förrän du sparar.
      </p>
      <div className="field">
        <label htmlFor="imp-text">Rader</label>
        <textarea
          id="imp-text"
          rows={6}
          value={text}
          spellCheck={false}
          placeholder={"2027-03-31\t900 000\n2027-06-30\t950 000"}
          onChange={(event) => {
            setText(event.target.value);
            setBesked(null);
          }}
        />
      </div>
      <div className="field">
        <label htmlFor="imp-fil">Eller en CSV-fil</label>
        <input
          id="imp-fil"
          type="file"
          accept=".csv,.txt,.tsv,text/csv,text/plain"
          onChange={(event) => {
            const fil = event.target.files?.[0];
            if (!fil) return;
            void fil.text().then((innehall) => {
              setText(innehall);
              setBesked(null);
            });
          }}
        />
      </div>
      {tolkat.fel.length > 0 ? (
        <ul className="import-errors" role="status">
          {tolkat.fel.map((f) => (
            <li key={`${String(f.rad)}-${f.text}`}>
              Rad {f.rad}: {f.text}
            </li>
          ))}
        </ul>
      ) : null}
      {tolkat.rader.length > 0 ? (
        <>
          <div className="table-wrap">
            <table className="years">
              <caption>Det här sparas</caption>
              <thead>
                <tr>
                  <th scope="col">Datum</th>
                  <th scope="col">ISK</th>
                  <th scope="col">Kapitalförsäkring</th>
                  <th scope="col">Aktie- och fondkonto</th>
                  <th scope="col">Insatt</th>
                </tr>
              </thead>
              <tbody>
                {tolkat.rader.map((r) => (
                  <tr key={r.datum}>
                    <th scope="row">{formatDate(r.datum)}</th>
                    <td>{kr(r.isk)}</td>
                    <td>{kr(r.kf)}</td>
                    <td>{kr(r.af)}</td>
                    <td>{r.insatt === null ? "Inte angivet" : kr(r.insatt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            <button type="button" className="primary" disabled={arbetar} onClick={spara}>
              {arbetar
                ? "Sparar"
                : `Spara ${String(tolkat.rader.length)} ${tolkat.rader.length === 1 ? "avstämning" : "avstämningar"}`}
            </button>
          </p>
        </>
      ) : null}
      {besked ? (
        <p className="hint" role="status">
          {besked}
        </p>
      ) : null}
    </details>
  );
}
