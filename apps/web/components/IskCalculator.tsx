"use client";

import Link from "next/link";
import { iskSkatt, ore } from "@frihetsplan/rules";
import { useState } from "react";
import { Disclaimer } from "@/components/Disclaimer";
import { KronorField, ResultRow, SelectField } from "@/components/fields";
import { Settle } from "@/components/Reveal";
import { TraceView } from "@/components/TraceView";
import { formatKr, parseKronor } from "@/lib/format";
import { useYear } from "@/lib/use-year";
import { YEARS } from "@/lib/years";

const QUARTERS = ["1 januari", "1 april", "1 juli", "1 oktober"] as const;

export function IskCalculator() {
  const [year, setYear] = useYear();
  const [values, setValues] = useState(["", "", "", ""]);
  const [deposits, setDeposits] = useState("");
  const [kf, setKf] = useState("");

  const parsed = values.map((v) => (v.trim() === "" ? ore(0) : parseKronor(v)));
  const parsedDeposits = deposits.trim() === "" ? ore(0) : parseKronor(deposits);
  const parsedKf = kf.trim() === "" ? ore(0) : parseKronor(kf);
  const [q1, q2, q3, q4] = parsed;
  const complete =
    q1 !== undefined &&
    q2 !== undefined &&
    q3 !== undefined &&
    q4 !== undefined &&
    parsedDeposits !== undefined &&
    parsedKf !== undefined;
  const anything = [...values, deposits, kf].some((v) => v.trim() !== "");

  const calculation =
    complete && anything
      ? iskSkatt(year, {
          konton: [{ kvartalsvarden: [q1, q2, q3, q4], insattningar: parsedDeposits }],
          kfUnderlag: parsedKf,
        })
      : null;

  const copyFirst = () => {
    setValues((current) => current.map(() => current[0] ?? ""));
  };

  return (
    <div className="calculator">
      <form
        className="inputs"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <SelectField
          id="isk-year"
          label="Inkomstår"
          value={String(year)}
          onChange={(v) => {
            setYear(Number(v));
          }}
        >
          {YEARS.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </SelectField>

        <fieldset>
          <legend>Värdet på ditt investeringssparkonto</legend>
          <p className="hint">
            Värdet vid ingången av varje kvartal. Har du flera konton kan du lägga ihop dem.
          </p>
          <div className="grid-2">
            {QUARTERS.map((label, index) => (
              <KronorField
                key={label}
                id={`isk-q${String(index + 1)}`}
                label={label}
                value={values[index] ?? ""}
                invalid={parsed[index] === undefined}
                onChange={(v) => {
                  setValues((current) => current.map((old, i) => (i === index ? v : old)));
                }}
              />
            ))}
          </div>
          <button type="button" className="link" onClick={copyFirst}>
            Använd värdet från 1 januari för alla kvartal
          </button>
        </fieldset>

        <KronorField
          id="isk-deposits"
          label="Insättningar under året"
          hint="Pengar du sätter in på kontot under året. Flytt från ett annat eget investeringssparkonto räknas inte."
          value={deposits}
          invalid={parsedDeposits === undefined}
          onChange={setDeposits}
        />

        <details className="more">
          <summary>Jag har också kapitalförsäkring eller PEPP-sparande</summary>
          <KronorField
            id="isk-kf"
            label="Underlag för kapitalförsäkring och PEPP"
            hint="Värdet den 1 januari plus årets inbetalningar. Inbetalningar under andra halvåret räknas till hälften. Den skattefria grundnivån delas mellan allt det här sparandet."
            value={kf}
            invalid={parsedKf === undefined}
            onChange={setKf}
          />
        </details>
      </form>

      <section className="result" aria-live="polite">
        <h2>Skatt på ditt ISK {year}</h2>
        {calculation === null ? (
          <p className="empty">
            Fyll i kontots värde vid varje kvartal, eller värdet den 1 januari och använd det för
            hela året. Ett tomt fält räknas inte som 0 kr.
          </p>
        ) : (
          <>
            <Settle className="headline" value={calculation.result.skatt}>
              {formatKr(calculation.result.skatt)}
            </Settle>
            <dl className="rows">
              <ResultRow
                label="Kapitalunderlag"
                value={formatKr(calculation.result.kapitalunderlag)}
              />
              <ResultRow
                label="Schablonintäkt"
                value={formatKr(calculation.result.schablonintakt)}
              />
              <ResultRow
                label="Avdrag för den skattefria grundnivån"
                value={formatKr(calculation.result.avdrag)}
                minus
              />
              <ResultRow
                label="Kvar att beskatta"
                value={formatKr(calculation.result.kvarAttBeskatta)}
              />
              <ResultRow label="Skatt" value={formatKr(calculation.result.skatt)} strong />
            </dl>
            <p className="assumption">
              Uträkningen utgår från att du inte har andra kapitalinkomster, förluster eller
              ränteutgifter under året. Schablonintäkten läggs ihop med dem i din deklaration, och
              då kan skatten bli en annan.
            </p>
            {calculation.result.avdragUtoverSchablonintakt > 0 ? (
              <p className="assumption">
                Ditt avdrag är {formatKr(calculation.result.avdragUtoverSchablonintakt)} större än
                schablonintäkten på ditt ISK. Den delen minskar andra kapitalinkomster och räknas
                inte med här.
              </p>
            ) : null}
            <TraceView trace={calculation.trace} year={year} />
            <p className="hint">
              Skatten är en del av en större bild. <Link href="/plan/">Bygg en plan</Link> för att
              se hur kontot räcker över tiden.
            </p>
            <Disclaimer />
          </>
        )}
      </section>
    </div>
  );
}
