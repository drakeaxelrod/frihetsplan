"use client";

import {
  forsamlingar,
  inkomstskatt,
  kommuner,
  kyrkoavgiftssats,
  multiplyDivideOre,
  ore,
  rateToString,
  roundToUnit,
  skattesatserForKommun,
} from "@frihetsplan/rules";
import { useMemo, useState } from "react";
import { Disclaimer } from "@/components/Disclaimer";
import { KronorField, ResultRow, SelectField } from "@/components/fields";
import { TraceView } from "@/components/TraceView";
import { formatKr, formatRate, parseKronor, titleCase } from "@/lib/format";
import { useYear } from "@/lib/use-year";
import { YEARS } from "@/lib/years";

const MONTHS = 12;

export function InkomstskattCalculator() {
  const [year, setYear] = useYear();
  const [born, setBorn] = useState("");
  const [salary, setSalary] = useState("");
  const [pension, setPension] = useState("");
  const [kommun, setKommun] = useState("");
  const [church, setChurch] = useState(false);
  const [forsamling, setForsamling] = useState("");

  const kommunList = useMemo(() => kommuner(year), [year]);
  const forsamlingList = useMemo(
    () => (kommun === "" ? [] : forsamlingar(year, kommun)),
    [year, kommun],
  );

  const bornYear = /^\d{4}$/.test(born.trim()) ? Number(born.trim()) : undefined;
  const bornValid = bornYear !== undefined && bornYear >= 1900 && bornYear <= year;
  const monthlySalary = salary.trim() === "" ? ore(0) : parseKronor(salary);
  const monthlyPension = pension.trim() === "" ? ore(0) : parseKronor(pension);
  const hasIncome = salary.trim() !== "" || pension.trim() !== "";
  const forsamlingChosen = !church || forsamlingList.includes(forsamling);

  const ready =
    bornValid &&
    monthlySalary !== undefined &&
    monthlyPension !== undefined &&
    hasIncome &&
    kommun !== "" &&
    forsamlingChosen;

  const rates = kommun === "" ? null : skattesatserForKommun(year, kommun);
  const calculation =
    ready && rates !== null
      ? inkomstskatt(year, {
          fodelsear: bornYear,
          arbetsinkomst: multiplyDivideOre(monthlySalary, MONTHS, 1, "floor"),
          pensionsinkomst: multiplyDivideOre(monthlyPension, MONTHS, 1, "floor"),
          kommunalSkattesats: rates.kommunalSkattesats,
          begravningsavgiftssats: rates.begravningsavgiftssats,
          ...(church ? { kyrkoavgiftssats: kyrkoavgiftssats(year, kommun, forsamling) } : {}),
        })
      : null;
  const r = calculation?.result;
  // A twelfth of the year, shown in whole kronor.
  const perMonth = (amount: number) =>
    formatKr(roundToUnit(multiplyDivideOre(ore(amount), 1, MONTHS, "floor"), ore(100), "floor"));

  return (
    <div className="calculator">
      <form
        className="inputs"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <SelectField
          id="tax-year"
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
          <label htmlFor="tax-born">Födelseår</label>
          <p className="hint" id="tax-born-hint">
            Åldern avgör vilket grundavdrag och jobbskatteavdrag du får.
          </p>
          <input
            id="tax-born"
            inputMode="numeric"
            autoComplete="bday-year"
            maxLength={4}
            value={born}
            aria-describedby="tax-born-hint"
            aria-invalid={born.trim() !== "" && !bornValid ? true : undefined}
            onChange={(event) => {
              setBorn(event.target.value);
            }}
          />
          {born.trim() !== "" && !bornValid ? (
            <p className="error">Skriv födelseåret med fyra siffror, till exempel 1975.</p>
          ) : null}
        </div>

        <KronorField
          id="tax-salary"
          label="Lön före skatt per månad"
          value={salary}
          invalid={monthlySalary === undefined}
          onChange={setSalary}
        />
        <KronorField
          id="tax-pension"
          label="Pension före skatt per månad"
          hint="Allmän pension, tjänstepension och privat pension sammanlagt. Lämna tomt om du inte tar ut pension."
          value={pension}
          invalid={monthlyPension === undefined}
          onChange={setPension}
        />

        <SelectField
          id="tax-kommun"
          label="Kommun"
          hint="Kommunen där du var folkbokförd den 1 november året före inkomståret."
          value={kommun}
          onChange={(v) => {
            setKommun(v);
            setForsamling("");
          }}
        >
          <option value="">Välj kommun</option>
          {kommunList.map((k) => (
            <option key={k.kod} value={k.kod}>
              {titleCase(k.namn)}
            </option>
          ))}
        </SelectField>
        {rates !== null ? (
          <p className="hint after">
            Kommunalskatt {formatRate(rateToString(rates.kommunalskatt))}, regionskatt{" "}
            {formatRate(rateToString(rates.regionskatt))}, begravningsavgift{" "}
            {formatRate(rateToString(rates.begravningsavgiftssats))}.
          </p>
        ) : null}

        <div className="field check">
          <input
            id="tax-church"
            type="checkbox"
            checked={church}
            onChange={(event) => {
              setChurch(event.target.checked);
            }}
          />
          <label htmlFor="tax-church">Jag betalar kyrkoavgift till Svenska kyrkan</label>
        </div>
        {church && kommun !== "" ? (
          <SelectField
            id="tax-forsamling"
            label="Församling"
            value={forsamling}
            onChange={setForsamling}
          >
            <option value="">Välj församling</option>
            {forsamlingList.map((name) => (
              <option key={name} value={name}>
                {titleCase(name)}
              </option>
            ))}
          </SelectField>
        ) : null}
      </form>

      <section className="result" aria-live="polite">
        <h2>Skatt på lön och pension {year}</h2>
        {calculation === null || r === undefined ? (
          <p className="empty">
            {church && kommun !== "" && !forsamlingChosen
              ? "Välj församling så räknas skatten ut här."
              : "Fyll i födelseår, inkomst och kommun så räknas skatten ut här."}
          </p>
        ) : (
          <>
            <p className="headline">
              {perMonth(r.efterSkatt)} <span>kvar per månad efter skatt</span>
            </p>
            <dl className="rows">
              <ResultRow
                label="Inkomst före skatt per år"
                value={formatKr(r.efterSkatt + r.skatt)}
              />
              <ResultRow label="Grundavdrag" value={formatKr(r.grundavdrag)} />
              <ResultRow
                label="Beskattningsbar inkomst"
                value={formatKr(r.beskattningsbarForvarvsinkomst)}
              />
              <ResultRow label="Kommunal inkomstskatt" value={formatKr(r.kommunalInkomstskatt)} />
              <ResultRow label="Statlig inkomstskatt" value={formatKr(r.statligInkomstskatt)} />
              <ResultRow label="Allmän pensionsavgift" value={formatKr(r.allmanPensionsavgift)} />
              <ResultRow
                label="Skattereduktion för pensionsavgiften"
                value={formatKr(r.skattereduktionPensionsavgift)}
                minus
              />
              <ResultRow label="Jobbskatteavdrag" value={formatKr(r.jobbskatteavdrag)} minus />
              <ResultRow
                label="Skattereduktion för förvärvsinkomst"
                value={formatKr(r.skattereduktionForvarvsinkomst)}
                minus
              />
              <ResultRow label="Begravningsavgift" value={formatKr(r.begravningsavgift)} />
              {church ? <ResultRow label="Kyrkoavgift" value={formatKr(r.kyrkoavgift)} /> : null}
              <ResultRow label="Public service-avgift" value={formatKr(r.publicServiceAvgift)} />
              <ResultRow label="Skatt och avgifter per år" value={formatKr(r.skatt)} strong />
              <ResultRow label="Kvar efter skatt per år" value={formatKr(r.efterSkatt)} strong />
            </dl>
            <p className="assumption">
              Uträkningen gäller slutlig skatt för hela året, med samma inkomst varje månad och utan
              andra inkomster eller avdrag. Den skatt som dras varje månad enligt skattetabellen kan
              skilja sig lite från en tolftedel av årets skatt.
            </p>
            <TraceView trace={calculation.trace} year={year} />
            <Disclaimer />
          </>
        )}
      </section>
    </div>
  );
}
