"use client";

import {
  applyRate,
  figure,
  kommuner,
  multiplyDivideOre,
  ore,
  rateFromPercent,
  skattesatserForKommun,
  yearsFigure,
  type Rate,
} from "@frihetsplan/rules";
import { kostnadsneutralPremie, lonevaxling, type LonevaxlingInput } from "@frihetsplan/sim";
import { useMemo, useState } from "react";
import { Disclaimer } from "@/components/Disclaimer";
import { KronorField, ResultRow, SelectField } from "@/components/fields";
import { TraceView } from "@/components/TraceView";
import { AVKASTNINGSSKATT_RANTA, RETURN_ASSUMPTIONS, RETURN_SOURCE } from "@/lib/assumptions";
import { formatDecimal, formatKr, formatWholeKr, parseKronor, titleCase } from "@/lib/format";
import { DEFAULT_YEAR } from "@/lib/years";

const MONTHS = 12;
const PERIODS = [5, 10, 15, 20];

function parseAge(text: string): number | undefined {
  return /^\d{2,3}$/.test(text.trim()) ? Number(text.trim()) : undefined;
}

function parsePercent(text: string, allowNegative: boolean): Rate | undefined {
  const cleaned = text.trim().replace(",", ".").replace("−", "-");
  if (!/^-?\d{1,2}(\.\d{1,2})?$/.test(cleaned)) return undefined;
  if (!allowNegative && cleaned.startsWith("-")) return undefined;
  return rateFromPercent(cleaned.replace(/^(-?)0+(?=\d)/, "$1"));
}

function signed(amount: number): string {
  return `${amount < 0 ? "−" : "+"} ${formatWholeKr(Math.abs(amount))}`;
}

function TextField(props: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  suffix?: string;
}) {
  return (
    <div className="field">
      <label htmlFor={props.id}>{props.label}</label>
      {props.hint ? <p className="hint">{props.hint}</p> : null}
      <div className={props.suffix ? "input-kr pct" : undefined}>
        <input
          id={props.id}
          inputMode="decimal"
          value={props.value}
          onChange={(event) => {
            props.onChange(event.target.value);
          }}
        />
        {props.suffix ? <span aria-hidden="true">{props.suffix}</span> : null}
      </div>
    </div>
  );
}

const defaultRanta = (() => {
  const f = figure(AVKASTNINGSSKATT_RANTA.year, AVKASTNINGSSKATT_RANTA.id);
  return f.kind === "scalar" ? f.value.replace(".", ",") : "";
})();

export function LonevaxlingCalculator() {
  const regelAr = DEFAULT_YEAR;
  const [born, setBorn] = useState("");
  const [salary, setSalary] = useState("");
  const [exchange, setExchange] = useState("");
  const [topup, setTopup] = useState<"hela" | "inget" | "eget">("hela");
  const [topupPct, setTopupPct] = useState("");
  const [saveTo, setSaveTo] = useState("65");
  const [payFrom, setPayFrom] = useState("65");
  const [period, setPeriod] = useState("10");
  const [otherPension, setOtherPension] = useState("");
  const [otherFrom, setOtherFrom] = useState("67");
  const [otherIsk, setOtherIsk] = useState("");
  const [feePension, setFeePension] = useState("0");
  const [feeIsk, setFeeIsk] = useState("0");
  const [ranta, setRanta] = useState(defaultRanta);
  const [kommun, setKommun] = useState("");
  const [returns, setReturns] = useState(RETURN_ASSUMPTIONS.map((a) => a.percent));

  const kommunList = useMemo(() => kommuner(regelAr), [regelAr]);
  const regler = {
    tidigast: yearsFigure(regelAr, "tjanstepension.tidigaste_alder"),
    kortast: yearsFigure(regelAr, "tjanstepension.kortaste_utbetalningstid"),
    fullAvgiftTill: yearsFigure(regelAr, "arbetsgivaravgift.alder_utan_full_avgift"),
  };
  // The top-up that costs the employer nothing, shown as percent with two decimals.
  const paslag = formatDecimal(
    ((kostnadsneutralPremie(regelAr, ore(10_000_000)) - 10_000_000) / 100_000).toFixed(2),
  );
  const labels = RETURN_ASSUMPTIONS.map((a) => a.label);

  const prepared = useMemo(() => {
    const fodelsear = /^\d{4}$/.test(born.trim()) ? Number(born.trim()) : undefined;
    const lon = salary.trim() === "" ? undefined : parseKronor(salary);
    const vaxling = exchange.trim() === "" ? undefined : parseKronor(exchange);
    const ovrig = otherPension.trim() === "" ? ore(0) : parseKronor(otherPension);
    const annat = otherIsk.trim() === "" ? ore(0) : parseKronor(otherIsk);
    const sparaTill = parseAge(saveTo);
    const uttagFran = parseAge(payFrom);
    const ovrigFran = parseAge(otherFrom);
    const avgiftPension = parsePercent(feePension, false);
    const avgiftIsk = parsePercent(feeIsk, false);
    const statslaneranta = parsePercent(ranta, true);
    const [r1, r2, r3] = returns.map((value) => parsePercent(value, true));
    const eget = topup === "eget" ? parsePercent(topupPct, false) : undefined;
    if (
      fodelsear === undefined ||
      lon === undefined ||
      vaxling === undefined ||
      ovrig === undefined ||
      annat === undefined ||
      sparaTill === undefined ||
      uttagFran === undefined ||
      ovrigFran === undefined ||
      avgiftPension === undefined ||
      avgiftIsk === undefined ||
      statslaneranta === undefined ||
      r1 === undefined ||
      r2 === undefined ||
      r3 === undefined ||
      kommun === "" ||
      (topup === "eget" && eget === undefined)
    ) {
      return null;
    }
    const alderNu = regelAr - fodelsear;
    if (vaxling <= 0 || vaxling >= lon || alderNu < 18) return null;
    const premie =
      topup === "hela"
        ? kostnadsneutralPremie(regelAr, vaxling)
        : topup === "inget" || eget === undefined
          ? vaxling
          : ore(vaxling + applyRate(vaxling, eget, "floor"));
    const satser = skattesatserForKommun(regelAr, kommun);
    const base: Omit<LonevaxlingInput, "realAvkastning" | "utbetalningsar"> = {
      regelAr,
      lonPerManad: lon,
      vaxlingPerManad: vaxling,
      premiePerManad: premie,
      alderNu,
      sparaTillAlder: sparaTill,
      uttagFranAlder: uttagFran,
      ovrigaPensioner:
        ovrig > 0
          ? [
              {
                namn: "ovrig",
                franAlder: ovrigFran,
                beloppPerAr: multiplyDivideOre(ovrig, MONTHS, 1, "floor"),
              },
            ]
          : [],
      avgiftPension,
      avgiftIsk,
      statslanerantaForAvkastningsskatt: statslaneranta,
      annatIskSparande: annat,
      kommunalSkattesats: satser.kommunalSkattesats,
      begravningsavgiftssats: satser.begravningsavgiftssats,
    };
    return { base, rates: [r1, r2, r3] as const, premie };
  }, [
    born,
    salary,
    exchange,
    topup,
    topupPct,
    saveTo,
    payFrom,
    otherPension,
    otherFrom,
    otherIsk,
    feePension,
    feeIsk,
    ranta,
    kommun,
    returns,
    regelAr,
  ]);

  const outcome = useMemo(() => {
    if (prepared === null) return null;
    const ar = Number(period);
    try {
      const scenarios = prepared.rates.map((realAvkastning) =>
        lonevaxling({ ...prepared.base, realAvkastning, utbetalningsar: ar }),
      );
      const perioder = PERIODS.map((utbetalningsar) => ({
        ar: utbetalningsar,
        skillnad: lonevaxling({
          ...prepared.base,
          realAvkastning: prepared.rates[1],
          utbetalningsar,
        }).result.skillnadForeAllmanPension,
      }));
      return { scenarios, perioder };
    } catch {
      // The engine refuses ages and payouts the rules do not allow; the text below says which.
      return null;
    }
  }, [prepared, period]);

  const middle = outcome?.scenarios[1];
  const r = middle?.result;
  const perMonth = (amount: number) =>
    formatWholeKr(multiplyDivideOre(ore(amount), 1, MONTHS, "floor"));

  return (
    <div className="calculator">
      <form
        className="inputs"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <TextField id="lv-born" label="Födelseår" value={born} onChange={setBorn} />
        <KronorField
          id="lv-salary"
          label="Lön före skatt per månad"
          hint="Före löneväxlingen."
          value={salary}
          onChange={setSalary}
        />
        <KronorField
          id="lv-exchange"
          label="Belopp du växlar per månad"
          value={exchange}
          onChange={setExchange}
        />
        <SelectField
          id="lv-topup"
          label="Arbetsgivarens påslag"
          hint="Arbetsgivaren betalar lägre avgifter på pension än på lön. En del arbetsgivare lägger mellanskillnaden till inbetalningen. Fråga din arbetsgivare vad som gäller."
          value={topup}
          onChange={(v) => {
            setTopup(v === "inget" || v === "eget" ? v : "hela");
          }}
        >
          <option value="hela">Hela mellanskillnaden ({paslag} procent)</option>
          <option value="inget">Inget påslag</option>
          <option value="eget">Annat påslag</option>
        </SelectField>
        {topup === "eget" ? (
          <TextField
            id="lv-topup-pct"
            label="Påslag"
            value={topupPct}
            onChange={setTopupPct}
            suffix="%"
          />
        ) : null}

        <div className="grid-3">
          <TextField id="lv-save-to" label="Spara till ålder" value={saveTo} onChange={setSaveTo} />
          <TextField
            id="lv-pay-from"
            label="Uttag från ålder"
            value={payFrom}
            onChange={setPayFrom}
          />
          <SelectField id="lv-period" label="Under" value={period} onChange={setPeriod}>
            {PERIODS.map((p) => (
              <option key={p} value={p}>
                {p} år
              </option>
            ))}
          </SelectField>
        </div>

        <KronorField
          id="lv-other-pension"
          label="Övrig pension per månad"
          hint="Allmän pension och annan tjänstepension före skatt, i dagens penningvärde. Den avgör hur hårt utbetalningen från löneväxlingen beskattas de år den betalas ut samtidigt."
          value={otherPension}
          onChange={setOtherPension}
        />
        <TextField
          id="lv-other-from"
          label="Den övriga pensionen betalas från ålder"
          value={otherFrom}
          onChange={setOtherFrom}
        />
        <KronorField
          id="lv-other-isk"
          label="Annat sparande i ISK, kapitalförsäkring och PEPP"
          hint="Den skattefria grundnivån går först till det sparandet. Det antas vara oförändrat."
          value={otherIsk}
          onChange={setOtherIsk}
        />
        <SelectField id="lv-kommun" label="Kommun" value={kommun} onChange={setKommun}>
          <option value="">Välj kommun</option>
          {kommunList.map((k) => (
            <option key={k.kod} value={k.kod}>
              {titleCase(k.namn)}
            </option>
          ))}
        </SelectField>

        <fieldset>
          <legend>Avkastning per år efter inflation</legend>
          <p className="hint">
            Samma avkastning antas för båda sparformerna. {RETURN_SOURCE.text}{" "}
            <a href={RETURN_SOURCE.url} target="_blank" rel="noopener noreferrer">
              {RETURN_SOURCE.title}
            </a>
          </p>
          <div className="grid-3">
            {RETURN_ASSUMPTIONS.map((assumption, index) => (
              <TextField
                key={assumption.label}
                id={`lv-r${String(index)}`}
                label={assumption.label}
                value={returns[index] ?? ""}
                onChange={(v) => {
                  setReturns((current) => current.map((old, i) => (i === index ? v : old)));
                }}
                suffix="%"
              />
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Avgifter och skatt på pensionskapitalet</legend>
          <p className="hint">
            Avgifter per år i procent av kapitalet, för respektive sparform. Avkastningsskatten på
            pensionskapital beror på statslåneräntan, som ändras varje år. Förvalet är det senast
            fastställda genomsnittet, {formatDecimal(defaultRanta.replace(",", "."))} procent (för{" "}
            {AVKASTNINGSSKATT_RANTA.year}).
          </p>
          <div className="grid-3">
            <TextField
              id="lv-fee-pension"
              label="Avgift pension"
              value={feePension}
              onChange={setFeePension}
              suffix="%"
            />
            <TextField
              id="lv-fee-isk"
              label="Avgift ISK"
              value={feeIsk}
              onChange={setFeeIsk}
              suffix="%"
            />
            <TextField
              id="lv-ranta"
              label="Statslåneränta"
              value={ranta}
              onChange={setRanta}
              suffix="%"
            />
          </div>
        </fieldset>
      </form>

      <section className="result" aria-live="polite">
        <h2>Löneväxling jämfört med ISK</h2>
        {prepared === null || outcome === null || middle === undefined || r === undefined ? (
          <p className="empty">
            Fyll i födelseår, lön, belopp att växla och kommun så räknas jämförelsen ut här.
            Sparandet måste pågå minst ett år och som längst till det år du fyller{" "}
            {regler.fullAvgiftTill}. Uttaget kan börja tidigast vid {regler.tidigast} års ålder,
            pågå minst {regler.kortast} år och inte börja före sparandet slutar.
          </p>
        ) : (
          <>
            {r.allmanPensionPaverkas ? (
              <p className="error">
                Din lön efter växlingen, {formatWholeKr(r.lonEfterVaxlingPerManad)} per månad, är så
                låg att du tjänar in mindre allmän pension:{" "}
                {formatWholeKr(r.forloradPensionsrattPerAr)} mindre i pensionsrätt varje år du
                växlar. Den förlusten är inte med i siffrorna nedan, så de visar löneväxlingen som
                bättre än den är. Pensionsmyndigheten avråder från löneväxling under den här
                lönenivån.
              </p>
            ) : null}
            <p className="headline">
              {signed(r.skillnadForeAllmanPension)}
              <span>
                löneväxling jämfört med ISK, i pengar att leva på efter skatt under {period} års
                utbetalning ({labels[1]?.toLowerCase()} avkastning)
                {r.allmanPensionPaverkas ? ", utan hänsyn till lägre allmän pension" : ""}
              </span>
            </p>
            <ul className="scenarios">
              {outcome.scenarios.map((scenario, index) => (
                <li key={labels[index]}>
                  <span>
                    {labels[index]} ({returns[index]} % per år)
                  </span>
                  <strong>{signed(scenario.result.skillnadForeAllmanPension)}</strong>
                </li>
              ))}
            </ul>
            <p className="assumption">
              Ett plus betyder att löneväxlingen ger mer, ett minus att ISK ger mer. Båda vägarna
              kostar dig lika mycket i lön efter skatt i dag.
            </p>

            <h3>Så blir det med {labels[1]?.toLowerCase()} avkastning</h3>
            <dl className="rows">
              <ResultRow
                label="Lägre lön efter skatt per månad"
                value={perMonth(r.nettolonMinskningPerAr)}
              />
              <ResultRow
                label="Inbetalning till pension per månad"
                value={formatKr(prepared.premie)}
              />
              <ResultRow
                label="Insättning på ISK per månad"
                value={perMonth(r.nettolonMinskningPerAr)}
              />
              <ResultRow
                label="Pensionskapital när utbetalningen börjar"
                value={formatWholeKr(r.pension.kapitalVidUttag)}
              />
              <ResultRow
                label="ISK-kapital när utbetalningen börjar"
                value={formatWholeKr(r.isk.kapitalVidUttag)}
              />
              <ResultRow
                label="Löneväxling: per månad efter skatt, första året"
                value={perMonth(r.pension.efterSkattPerAr[0] ?? 0)}
              />
              <ResultRow
                label="ISK: per månad, första året"
                value={perMonth(r.isk.efterSkattPerAr[0] ?? 0)}
              />
              <ResultRow
                label="Skatt på utbetalningarna från pensionen"
                value={formatWholeKr(r.pension.summaSkattVidUttag)}
                minus
              />
              <ResultRow
                label="Löneväxling: kvar att leva på, hela tiden"
                value={formatWholeKr(r.pension.summaEfterSkatt)}
                strong
              />
              <ResultRow
                label="ISK: kvar att leva på, hela tiden"
                value={formatWholeKr(r.isk.summaEfterSkatt)}
                strong
              />
            </dl>

            {r.sjukpenningPaverkas ? (
              <p className="error">
                Din lön efter växlingen är lägre än taket för sjukpenninggrundande inkomst. Då blir
                sjukpenning och föräldrapenning lägre. Det är inte med i jämförelsen.
              </p>
            ) : null}

            <h3>Skillnaden vid olika utbetalningstider</h3>
            <ul className="scenarios">
              {outcome.perioder.map((p) => (
                <li key={p.ar}>
                  <span>{p.ar} år</span>
                  <strong>{signed(p.skillnad)}</strong>
                </li>
              ))}
            </ul>
            <p className="assumption">
              En kortare utbetalningstid ger högre belopp per år och därmed ofta högre skatt på
              pensionen. En längre tid ger större summor för båda sparformerna, eftersom kapitalet
              hinner växa mer, så jämför också beloppen per månad ovan.
            </p>

            <TraceView trace={middle.trace} year={regelAr} />

            <p className="assumption">
              Så här räknar vi: alla belopp är i dagens penningvärde och reglerna för inkomståret{" "}
              {regelAr} antas gälla oförändrade. Insättningarna görs i slutet av varje år.
              Utbetalningen är ett jämnt belopp per år från början av första året, för båda
              sparformerna. Summorna är inte nuvärdesberäknade. Inte med i uträkningen: lägre allmän
              pension om lönen blir för låg, hur din ordinarie tjänstepension, sjuklön och andra
              förmåner från arbetsgivaren påverkas av lägre lön, och att pensionskapitalet är låst
              till tidigast {regler.tidigast} års ålder medan ett ISK kan användas när som helst.
            </p>
            <Disclaimer />
          </>
        )}
      </section>
    </div>
  );
}
