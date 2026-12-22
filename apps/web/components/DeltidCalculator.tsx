"use client";

import {
  kommuner,
  multiplyDivideOre,
  ore,
  rateFromDecimal,
  roundToUnit,
  skattesatserForKommun,
  TJANSTEPENSIONSAVTAL,
  type Avtal,
} from "@frihetsplan/rules";
import { deltid } from "@frihetsplan/sim";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Disclaimer } from "@/components/Disclaimer";
import { KronorField, SelectField } from "@/components/fields";
import { TraceView } from "@/components/TraceView";
import { formatKr, parseKronor, titleCase } from "@/lib/format";
import { useYear } from "@/lib/use-year";
import { YEARS } from "@/lib/years";

const MONTHS = 12;
const ANDELAR = [90, 80, 75, 60, 50] as const;

/**
 * Working less: full time against a lower share, for one income year. Pay after tax, pension
 * rights for allmän pension and the employer's pension premium, each as the rules give them.
 */
export function DeltidCalculator() {
  const [year, setYear] = useYear();
  const [born, setBorn] = useState("");
  const [salary, setSalary] = useState("");
  const [kommun, setKommun] = useState("");
  const [andel, setAndel] = useState("80");
  const [avtal, setAvtal] = useState<"" | Avtal>("");

  const kommunList = useMemo(() => kommuner(year), [year]);
  const bornYear = /^\d{4}$/.test(born.trim()) ? Number(born.trim()) : undefined;
  const bornValid = bornYear !== undefined && bornYear >= 1900 && bornYear <= year;
  const monthly = salary.trim() === "" ? undefined : parseKronor(salary);
  const rates = kommun === "" ? null : skattesatserForKommun(year, kommun);

  const calculation = useMemo(() => {
    if (!bornValid || monthly === undefined || monthly === 0 || rates === null) return null;
    return deltid({
      year,
      fodelsear: bornYear,
      lonPerArHeltid: multiplyDivideOre(monthly, MONTHS, 1, "floor"),
      andel: rateFromDecimal(`0.${andel}`),
      kommunalSkattesats: rates.kommunalSkattesats,
      begravningsavgiftssats: rates.begravningsavgiftssats,
      ...(avtal === "" ? {} : { avtal }),
    });
  }, [year, bornValid, bornYear, monthly, rates, andel, avtal]);
  const r = calculation?.result;

  const perMonth = (amount: number) =>
    formatKr(roundToUnit(multiplyDivideOre(ore(amount), 1, MONTHS, "floor"), ore(100), "floor"));
  // Agreements with premium rates read from their source. The rest cannot be computed here.
  const medPremie = Object.entries(TJANSTEPENSIONSAVTAL).filter(([, a]) => a.premie !== undefined);
  const valt = avtal === "" ? undefined : TJANSTEPENSIONSAVTAL[avtal];
  // Null from the engine means "not computed here", never "nothing is paid".
  const premieSaknas =
    r !== undefined && valt !== undefined && r.heltid.tjanstepensionspremie === null
      ? valt.premie === undefined
        ? `${valt.namn} är inte premiebestämd rakt igenom, så inbetalningen går inte att räkna ut från lönen.`
        : !valt.premie.galler.includes(year)
          ? `Premierna för ${valt.namn} är inte kontrollerade för ${String(year)}. Välj ett annat inkomstår för att se dem.`
          : `Inbetalningen till ${valt.namn} räknas inte ut här för den här åldern eller lönen. Det betyder inte att ingenting betalas in.`
      : null;

  return (
    <div className="calculator">
      <form
        className="inputs"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <SelectField
          id="dt-year"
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
        <div className="field">
          <label htmlFor="dt-born">Födelseår</label>
          <input
            id="dt-born"
            inputMode="numeric"
            autoComplete="bday-year"
            maxLength={4}
            value={born}
            aria-invalid={born.trim() !== "" && !bornValid ? true : undefined}
            onChange={(event) => {
              setBorn(event.target.value);
            }}
          />
          {born.trim() !== "" && !bornValid ? (
            <p className="error">Skriv födelseåret med fyra siffror, till exempel 1985.</p>
          ) : null}
        </div>
        <KronorField
          id="dt-salary"
          label="Lön före skatt per månad på heltid"
          value={salary}
          invalid={salary.trim() !== "" && monthly === undefined}
          onChange={setSalary}
        />
        <SelectField
          id="dt-andel"
          label="Arbetstid att jämföra med"
          hint="Lönen räknas ned i samma mån som arbetstiden."
          value={andel}
          onChange={setAndel}
        >
          {ANDELAR.map((a) => (
            <option key={a} value={a}>
              {a} % av heltid
            </option>
          ))}
        </SelectField>
        <SelectField id="dt-kommun" label="Kommun" value={kommun} onChange={setKommun}>
          <option value="">Välj kommun</option>
          {kommunList.map((k) => (
            <option key={k.kod} value={k.kod}>
              {titleCase(k.namn)}
            </option>
          ))}
        </SelectField>
        <SelectField
          id="dt-avtal"
          label="Tjänstepensionsavtal"
          hint="Valfritt. Då räknas också arbetsgivarens inbetalning till tjänstepensionen."
          value={avtal}
          onChange={(v) => {
            setAvtal(v === "" ? "" : (v as Avtal));
          }}
        >
          <option value="">Annat eller vet inte</option>
          {medPremie.map(([key, a]) => (
            <option key={key} value={key}>
              {a.namn}
            </option>
          ))}
        </SelectField>
      </form>

      <section className="result" aria-live="polite">
        <h2>
          Heltid mot {andel} % under {year}
        </h2>
        {calculation === null || r === undefined ? (
          <p className="empty">Fyll i födelseår, lön och kommun så räknas skillnaden ut här.</p>
        ) : (
          <>
            <p className="headline">
              {perMonth(r.skillnad.efterSkatt)}{" "}
              <span>
                mindre per månad efter skatt, av {perMonth(r.skillnad.lon)} mindre i lön före skatt
              </span>
            </p>
            <div className="table-scroll">
              <table className="compare">
                <thead>
                  <tr>
                    <th scope="col">Per år</th>
                    <th scope="col">Heltid</th>
                    <th scope="col">{andel} %</th>
                    <th scope="col">Skillnad</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Lön före skatt</th>
                    <td>{formatKr(r.heltid.lon)}</td>
                    <td>{formatKr(r.deltid.lon)}</td>
                    <td>− {formatKr(r.skillnad.lon)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Lön efter skatt</th>
                    <td>{formatKr(r.heltid.efterSkatt)}</td>
                    <td>{formatKr(r.deltid.efterSkatt)}</td>
                    <td>− {formatKr(r.skillnad.efterSkatt)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Pensionsrätt till allmän pension</th>
                    <td>{formatKr(r.heltid.pensionsratt)}</td>
                    <td>{formatKr(r.deltid.pensionsratt)}</td>
                    <td>− {formatKr(r.skillnad.pensionsratt)}</td>
                  </tr>
                  {r.heltid.tjanstepensionspremie !== null &&
                  r.deltid.tjanstepensionspremie !== null &&
                  r.skillnad.tjanstepensionspremie !== null ? (
                    <tr>
                      <th scope="row">Inbetalning till tjänstepension</th>
                      <td>{formatKr(r.heltid.tjanstepensionspremie)}</td>
                      <td>{formatKr(r.deltid.tjanstepensionspremie)}</td>
                      <td>− {formatKr(r.skillnad.tjanstepensionspremie)}</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            {premieSaknas ? <p className="assumption">{premieSaknas}</p> : null}
            {r.overIntjanandetaket ? (
              <p className="assumption">
                Heltidslönen når taket för pensionsrätt till allmän pension. Den del av lönen som
                ligger över taket ger ingen pensionsrätt, så att gå ner i tid sänker pensionsrätten
                mindre än lönen, eller inte alls.
              </p>
            ) : null}
            {avtal === "akap_kr" ? (
              <p className="assumption">
                AKAP-KR har en nedtrappningsförmån: arbetsgivare och anställd kan komma överens om
                att arbetstiden går ned till 80 procent medan pensionsavgiften räknas på
                heltidslönen. Det räknas inte här; med en sådan överenskommelse ändras inte
                inbetalningen.
              </p>
            ) : null}
            <p className="assumption">
              Pensionsrätten och inbetalningen är det som tjänas in under ett år, inte pension per
              månad. Vad de blir värda som pension beror på hur pensionssystemet räknas upp, på
              avkastning och på delningstal, som fastställs först när din årskull närmar sig
              pensionsåldern, så det räknar vi inte ut.
            </p>
            <p className="assumption">
              Så här är det räknat: lönen är jämnt fördelad över året och sjunker lika mycket som
              arbetstiden. Åldern är den du fyller under året, och inbetalningen till
              tjänstepensionen räknas för hela året; det år du börjar eller slutar omfattas kan den
              därför vara upp till elva månader fel. Pensionsrätt för barnår ingår inte, och inte
              heller kyrkoavgift eller ersättningar som följer lönen, till exempel sjukpenning och
              föräldrapenning. Mer om vad som påverkar pensionen finns hos{" "}
              <a
                href="https://www.pensionsmyndigheten.se/forsta-din-pension/vad-paverkar-din-pension/handelser-i-livet-som-kan-paverka-pensionen"
                rel="noopener noreferrer"
              >
                Pensionsmyndigheten
              </a>
              . Din egen prognos ser du på minPension.
            </p>
            <TraceView trace={calculation.trace} year={year} />
            <p className="hint">
              Vill du se vad en lägre lön gör med året då du kan sluta arbeta?{" "}
              <Link href="/plan/">Bygg en plan</Link> med den lägre lönen och det sparande som blir
              kvar.
            </p>
            <Disclaimer />
          </>
        )}
      </section>
    </div>
  );
}
