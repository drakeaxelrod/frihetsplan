"use client";

import {
  kommuner,
  kontrolleraUttag,
  multiplyDivideOre,
  ore,
  pensionsaldrar,
  rateFromPercent,
  skattesatserForKommun,
  tidigasteAlderEnligtAvtal,
  TJANSTEPENSIONSAVTAL,
  yearsFigure,
  type Avtal,
  type Tjanstepensionsavtal,
  type Ore,
  type Rate,
} from "@frihetsplan/rules";
import {
  jamforUttagstider,
  projicera,
  jamforUttagsordningar,
  tidigasteSlutaJobbaAlder,
  type Konto,
  type Pension,
  type Plan,
} from "@frihetsplan/sim";
import { useMemo, useState } from "react";
import { BalanceChart, BridgeChart } from "@/components/BridgeChart";
import { Disclaimer } from "@/components/Disclaimer";
import { KronorField, SelectField } from "@/components/fields";
import { TraceView } from "@/components/TraceView";
import { RETURN_ASSUMPTIONS, RETURN_SOURCE } from "@/lib/assumptions";
import { chartRow } from "@/lib/chart-rows";
import { formatKr, formatWholeKr, parseKronor, titleCase } from "@/lib/format";
import { DEFAULT_YEAR } from "@/lib/years";

const MONTHS = 12;
const HORIZONS = [85, 90, 95, 100];
const LATEST_STOP = 75;
const ORDERS = ["isk,kf,af", "isk,af,kf", "kf,isk,af", "kf,af,isk", "af,isk,kf", "af,kf,isk"];
const ACCOUNT_LABELS: Record<string, string> = {
  isk: "ISK",
  kf: "kapitalförsäkring",
  af: "vanligt konto",
};

function orderLabel(order: readonly string[]): string {
  const text = order.map((k) => ACCOUNT_LABELS[k] ?? k).join(", sedan ");
  return text.charAt(0).toLocaleUpperCase("sv") + text.slice(1);
}
/** Pensionsmyndigheten's examples of fixed periods: "exempelvis under 5, 10, 15 eller 20 års tid". */
const PERIODS = [5, 10, 15, 20];

function parseAge(text: string): number | undefined {
  return /^\d{2,3}$/.test(text.trim()) ? Number(text.trim()) : undefined;
}

/** "3", "3,5" or "-1.25" as a percentage. */
function parsePercent(text: string): Rate | undefined {
  const cleaned = text.trim().replace(",", ".").replace("−", "-");
  if (!/^-?\d{1,2}(\.\d{1,2})?$/.test(cleaned)) return undefined;
  return rateFromPercent(cleaned.replace(/^(-?)0+(?=\d)/, "$1"));
}

function yearly(monthly: Ore): Ore {
  return multiplyDivideOre(monthly, MONTHS, 1, "floor");
}

function AgeField(props: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="field">
      <label htmlFor={props.id}>{props.label}</label>
      {props.hint ? <p className="hint">{props.hint}</p> : null}
      <input
        id={props.id}
        inputMode="numeric"
        maxLength={3}
        value={props.value}
        onChange={(event) => {
          props.onChange(event.target.value);
        }}
      />
    </div>
  );
}

export function SlutaJobbaCalculator() {
  const regelAr = DEFAULT_YEAR;
  const [born, setBorn] = useState("");
  const [salary, setSalary] = useState("");
  const [saving, setSaving] = useState("");
  const [isk, setIsk] = useState("");
  const [kf, setKf] = useState("");
  const [afVarde, setAfVarde] = useState("");
  const [afKostnad, setAfKostnad] = useState("");
  const [fee, setFee] = useState("0");
  const [order, setOrder] = useState("isk,kf,af");
  const [fall, setFall] = useState("");
  const [spending, setSpending] = useState("");
  const [kommun, setKommun] = useState("");
  const [horizon, setHorizon] = useState("95");
  const [allmanAge, setAllmanAge] = useState("");
  const [allman, setAllman] = useState("");
  const [tjpFrom, setTjpFrom] = useState("");
  const [tjpTo, setTjpTo] = useState("");
  const [tjp, setTjp] = useState("");
  const [avtal, setAvtal] = useState<"" | Avtal>("");
  const [tjpKapital, setTjpKapital] = useState("");
  const [returns, setReturns] = useState(RETURN_ASSUMPTIONS.map((a) => a.percent));
  const [stopChoice, setStopChoice] = useState<number | null>(null);
  const [selected, setSelected] = useState(0);

  const kommunList = useMemo(() => kommuner(regelAr), [regelAr]);
  const regler = {
    tidigast: yearsFigure(regelAr, "tjanstepension.tidigaste_alder"),
    kortast: yearsFigure(regelAr, "tjanstepension.kortaste_utbetalningstid"),
    kortastTillSlut: yearsFigure(regelAr, "tjanstepension.kortaste_utbetalningstid_till_slutalder"),
    slutalder: yearsFigure(regelAr, "tjanstepension.slutalder_for_kortare_tid"),
  };
  const bornYear = /^\d{4}$/.test(born.trim()) ? Number(born.trim()) : undefined;
  const aldrar = bornYear === undefined ? null : pensionsaldrar(bornYear);
  const allmanFor = parseAge(allmanAge);
  const tjpStartAge = parseAge(tjpFrom);
  const tjpEndAge = parseAge(tjpTo);
  const tjpProblem =
    tjpStartAge === undefined
      ? []
      : kontrolleraUttag(regelAr, {
          franAlder: tjpStartAge,
          ar: tjpEndAge !== undefined && tjpEndAge > tjpStartAge ? tjpEndAge - tjpStartAge : null,
          ...(avtal === "" ? {} : { avtal }),
          ...(bornYear === undefined ? {} : { fodelsear: bornYear }),
        });
  const avtalInfo: Tjanstepensionsavtal | null = avtal === "" ? null : TJANSTEPENSIONSAVTAL[avtal];
  const avtalTidigast = avtal === "" ? null : tidigasteAlderEnligtAvtal(avtal, bornYear);
  const forTidigt = aldrar !== null && allmanFor !== undefined && allmanFor < aldrar.tidigastUttag;

  const input = useMemo(() => {
    const fodelsear = /^\d{4}$/.test(born.trim()) ? Number(born.trim()) : undefined;
    const amounts = [salary, saving, isk, spending].map((v) =>
      v.trim() === "" ? undefined : parseKronor(v),
    );
    const [lon, spar, kapital, utgifter] = amounts;
    const rates = returns.map(parsePercent);
    const [r1, r2, r3] = rates;
    const kfKapital = kf.trim() === "" ? ore(0) : parseKronor(kf);
    const afKapital = afVarde.trim() === "" ? ore(0) : parseKronor(afVarde);
    // Without a typed cost the holdings are taken to have cost what they are worth: no gain.
    const afOmkostnad = afKostnad.trim() === "" ? afKapital : parseKronor(afKostnad);
    const avgift = parsePercent(fee);
    if (
      kfKapital === undefined ||
      afKapital === undefined ||
      afOmkostnad === undefined ||
      avgift === undefined ||
      avgift.numerator < 0n ||
      fodelsear === undefined ||
      lon === undefined ||
      spar === undefined ||
      kapital === undefined ||
      utgifter === undefined ||
      r1 === undefined ||
      r2 === undefined ||
      r3 === undefined ||
      kommun === ""
    ) {
      return null;
    }
    const alderNu = regelAr - fodelsear;
    if (alderNu < 18 || alderNu > LATEST_STOP) return null;

    const pensioner: Pension[] = [];
    const allmanFrom = parseAge(allmanAge);
    const allmanBelopp = allman.trim() === "" ? undefined : parseKronor(allman);
    if (allmanFrom !== undefined && allmanBelopp !== undefined) {
      pensioner.push({ namn: "allman", franAlder: allmanFrom, beloppPerAr: yearly(allmanBelopp) });
    }
    const tjpStart = parseAge(tjpFrom);
    const tjpEnd = parseAge(tjpTo);
    const tjpBelopp = tjp.trim() === "" ? undefined : parseKronor(tjp);
    if (tjpStart !== undefined && tjpBelopp !== undefined) {
      pensioner.push({
        namn: "tjanstepension",
        franAlder: tjpStart,
        beloppPerAr: yearly(tjpBelopp),
        ...(tjpEnd !== undefined && tjpEnd > tjpStart ? { tillAlder: tjpEnd } : {}),
      });
    }
    const satser = skattesatserForKommun(regelAr, kommun);
    const base: Omit<Plan, "slutaJobbaAlder" | "realAvkastning"> = {
      startAr: regelAr,
      regelAr,
      fodelsear,
      tillAlder: Number(horizon),
      lonPerAr: yearly(lon),
      sparandePerAr: yearly(spar),
      utgifterPerAr: yearly(utgifter),
      isk: kapital,
      kf: kfKapital,
      af: { varde: afKapital, omkostnadsbelopp: afOmkostnad },
      avgift,
      uttagsordning: order
        .split(",")
        .filter((k): k is Konto => k === "isk" || k === "kf" || k === "af"),
      pensioner,
      kommunalSkattesats: satser.kommunalSkattesats,
      begravningsavgiftssats: satser.begravningsavgiftssats,
    };
    return { base, alderNu, rates: [r1, r2, r3] as const };
  }, [
    born,
    salary,
    saving,
    isk,
    kf,
    afVarde,
    afKostnad,
    fee,
    order,
    spending,
    kommun,
    horizon,
    allmanAge,
    allman,
    tjpFrom,
    tjpTo,
    tjp,
    returns,
    regelAr,
  ]);

  const fallRate = useMemo(() => {
    const parsed = fall.trim() === "" ? undefined : parsePercent(fall);
    return parsed !== undefined && parsed.numerator > 0n ? parsed : undefined;
  }, [fall]);

  const outcome = useMemo(() => {
    if (input === null) return null;
    const { base, alderNu, rates } = input;
    const earliest = rates.map((realAvkastning) =>
      tidigasteSlutaJobbaAlder({ ...base, realAvkastning }, alderNu, LATEST_STOP),
    );
    const earliestWithFall =
      fallRate === undefined
        ? null
        : rates.map((realAvkastning) =>
            tidigasteSlutaJobbaAlder({ ...base, realAvkastning }, alderNu, LATEST_STOP, fallRate),
          );
    return { earliest, earliestWithFall };
  }, [input, fallRate]);

  const middleEarliest = outcome?.earliest[1] ?? null;
  const stopAge =
    stopChoice ??
    middleEarliest ??
    (input ? Math.min(Math.max(input.alderNu, 65), LATEST_STOP) : null);

  const shown = useMemo(() => {
    if (input === null || stopAge === null) return null;
    return input.rates.map((realAvkastning) =>
      projicera({
        ...input.base,
        realAvkastning,
        slutaJobbaAlder: stopAge,
        ...(fallRate === undefined ? {} : { borsfall: { alder: stopAge, andel: fallRate } }),
      }),
    );
  }, [input, stopAge, fallRate]);

  const orders = useMemo(() => {
    const rate = input?.rates[1];
    if (input === null || stopAge === null || rate === undefined) return null;
    const all = jamforUttagsordningar({
      ...input.base,
      realAvkastning: rate,
      slutaJobbaAlder: stopAge,
    });
    return all.length > 1 ? all : null;
  }, [input, stopAge]);

  const comparison = useMemo(() => {
    const kapital = tjpKapital.trim() === "" ? undefined : parseKronor(tjpKapital);
    const start = parseAge(tjpFrom);
    const rate = input?.rates[1];
    if (
      input === null ||
      stopAge === null ||
      kapital === undefined ||
      start === undefined ||
      rate === undefined
    ) {
      return null;
    }
    const perioder = PERIODS.filter(
      (ar) =>
        kontrolleraUttag(regelAr, {
          franAlder: start,
          ar,
          ...(avtal === "" ? {} : { avtal }),
          fodelsear: input.base.fodelsear,
        }).length === 0 &&
        // Only periods whose payments all fall inside the plan can be compared.
        start >= input.alderNu &&
        start + ar - 1 <= input.base.tillAlder,
    );
    if (perioder.length === 0) return null;
    // The compared pension replaces the amount typed above.
    const plan: Plan = {
      ...input.base,
      pensioner: input.base.pensioner.filter((p) => p.namn !== "tjanstepension"),
      realAvkastning: rate,
      slutaJobbaAlder: stopAge,
    };
    return jamforUttagstider(plan, {
      namn: "tjanstepension",
      kapital,
      franAlder: start,
      avkastning: rate,
      perioder,
    }).result;
  }, [input, stopAge, tjpKapital, tjpFrom, avtal, regelAr]);

  const middle = shown?.[1];
  const row = middle?.result.ar[Math.min(selected, middle.result.ar.length - 1)];
  const rowTrace = middle?.trace[Math.min(selected, middle.trace.length - 1)];
  const ages = (outcome?.earliest ?? []).filter((a): a is number => a !== null);
  const labels = RETURN_ASSUMPTIONS.map((a) => a.label);

  return (
    <div className="calculator">
      <form
        className="inputs"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <div className="field">
          <label htmlFor="sj-born">Födelseår</label>
          <input
            id="sj-born"
            inputMode="numeric"
            maxLength={4}
            autoComplete="bday-year"
            value={born}
            onChange={(event) => {
              setBorn(event.target.value);
            }}
          />
        </div>
        <KronorField
          id="sj-salary"
          label="Lön före skatt per månad"
          value={salary}
          onChange={setSalary}
        />
        <KronorField
          id="sj-saving"
          label="Sparande per månad"
          hint="Det du sätter in på investeringssparkonto varje månad så länge du arbetar."
          value={saving}
          onChange={setSaving}
        />
        <KronorField
          id="sj-isk"
          label="Sparat på investeringssparkonto i dag"
          value={isk}
          onChange={setIsk}
        />
        <details className="more">
          <summary>Jag har också kapitalförsäkring eller fonder på vanligt konto</summary>
          <KronorField
            id="sj-kf"
            label="Kapitalförsäkring, värde i dag"
            value={kf}
            onChange={setKf}
          />
          <KronorField
            id="sj-af"
            label="Fonder på vanligt konto, värde i dag"
            hint="Ett fondkonto eller en depå där vinsten beskattas när du säljer."
            value={afVarde}
            onChange={setAfVarde}
          />
          <KronorField
            id="sj-af-cost"
            label="Vad de fonderna kostade att köpa"
            hint="Omkostnadsbeloppet. Skillnaden mot värdet är vinst som beskattas när du säljer. Lämnar du tomt räknas det som att det inte finns någon vinst."
            value={afKostnad}
            onChange={setAfKostnad}
          />
          <SelectField
            id="sj-order"
            label="Ta ut pengar i den här ordningen"
            hint="Vilket sparande som används först när du behöver ta ut pengar."
            value={order}
            onChange={setOrder}
          >
            {ORDERS.map((o) => (
              <option key={o} value={o}>
                {orderLabel(o.split(","))}
              </option>
            ))}
          </SelectField>
        </details>
        <div className="field">
          <label htmlFor="sj-fee">Avgift på sparandet per år</label>
          <p className="hint">I procent av sparandet. Den dras från avkastningen.</p>
          <div className="input-kr pct">
            <input
              id="sj-fee"
              inputMode="decimal"
              value={fee}
              onChange={(event) => {
                setFee(event.target.value);
              }}
            />
            <span aria-hidden="true">%</span>
          </div>
        </div>
        <KronorField
          id="sj-spending"
          label="Utgifter per månad när du slutat arbeta"
          hint="Det du vill kunna leva på efter skatt, i dagens penningvärde."
          value={spending}
          onChange={setSpending}
        />
        <SelectField id="sj-kommun" label="Kommun" value={kommun} onChange={setKommun}>
          <option value="">Välj kommun</option>
          {kommunList.map((k) => (
            <option key={k.kod} value={k.kod}>
              {titleCase(k.namn)}
            </option>
          ))}
        </SelectField>

        <fieldset>
          <legend>Allmän pension</legend>
          <p className="hint">
            Belopp före skatt i dagens penningvärde, från din prognos hos Pensionsmyndigheten eller
            minPension. Beloppet beror på när du tar ut pensionen, så använd prognosen för den ålder
            du anger. Vilken ålder du tidigast kan ta ut den vid beror på ditt födelseår:{" "}
            <a
              href="https://www.pensionsmyndigheten.se/ga-i-pension/planera-din-pension/pensionsaldrar-och-riktalder"
              target="_blank"
              rel="noopener noreferrer"
            >
              se din riktålder hos Pensionsmyndigheten
            </a>
            .
          </p>
          <div className="grid-2">
            <AgeField
              id="sj-allman-age"
              label="Från ålder"
              value={allmanAge}
              onChange={setAllmanAge}
            />
            <KronorField id="sj-allman" label="Per månad" value={allman} onChange={setAllman} />
          </div>
          {aldrar !== null ? (
            <p className="hint">
              Född {born.trim()}: din riktålder är {aldrar.riktalder} år
              {aldrar.riktalderBeslutad ? "" : " enligt Pensionsmyndighetens senaste prognos"}, och
              du kan tidigast ta ut inkomstpension och premiepension vid {aldrar.tidigastUttag} år
              {aldrar.tidigastUttagBeslutad ? "" : " enligt prognosen"}.
              {aldrar.riktalderBeslutad && aldrar.tidigastUttagBeslutad
                ? ""
                : " Prognosen görs om varje år och kan ändras."}
            </p>
          ) : null}
          {forTidigt ? (
            <p className="error">
              Åldern du har angett är lägre än den tidigaste åldern ovan. Uträkningen använder ändå
              det du har skrivit.
            </p>
          ) : null}
        </fieldset>

        <fieldset>
          <legend>Tjänstepension</legend>
          <SelectField
            id="sj-avtal"
            label="Avtal"
            value={avtal}
            onChange={(v) => {
              setAvtal(v in TJANSTEPENSIONSAVTAL ? (v as Avtal) : "");
            }}
          >
            <option value="">Annat eller vet inte</option>
            {(Object.keys(TJANSTEPENSIONSAVTAL) as Avtal[]).map((key) => (
              <option key={key} value={key}>
                {TJANSTEPENSIONSAVTAL[key].namn}
              </option>
            ))}
          </SelectField>
          {avtalInfo !== null ? (
            <p className="hint">
              {avtalInfo.namn}:{" "}
              {avtalInfo.ordinarieAlder === null
                ? "betalas ut när du ansöker om det"
                : `betalas ut från ${String(avtalInfo.ordinarieAlder)} år och livet ut om du inte väljer något annat`}
              {avtalInfo.kommandeOrdinarieAlder
                ? ` (från ${String(avtalInfo.kommandeOrdinarieAlder.alder)} år från och med ${avtalInfo.kommandeOrdinarieAlder.franDatum.slice(0, 4)})`
                : ""}
              . Tidigast från {avtalTidigast ?? avtalInfo.tidigasteAlder} år
              {avtalInfo.tidigasteAlderRelativtAllmanPension === undefined
                ? ""
                : ", en ålder som följer den lägsta åldern för allmän pension och kan ändras"}
              , och på kortast {avtalInfo.kortasteTid} år
              {avtalInfo.langstaTid === null
                ? ""
                : ` och längst ${String(avtalInfo.langstaTid)} år`}{" "}
              om du väljer en bestämd tid. Avtalet kan ha flera delar med olika regler, och det
              pensionsbolag du har valt kan ha andra villkor.{" "}
              <a href={avtalInfo.kallor[0]?.url} target="_blank" rel="noopener noreferrer">
                {avtalInfo.kallor[0]?.title}
              </a>
            </p>
          ) : null}
          <p className="hint">
            Belopp före skatt i dagens penningvärde. Lämna Till ålder tomt om den betalas ut livet
            ut.
          </p>
          <div className="grid-2">
            <AgeField id="sj-tjp-from" label="Från ålder" value={tjpFrom} onChange={setTjpFrom} />
            <AgeField id="sj-tjp-to" label="Till ålder" value={tjpTo} onChange={setTjpTo} />
          </div>
          <KronorField id="sj-tjp" label="Per månad" value={tjp} onChange={setTjp} />
          {tjpProblem.includes("for_tidigt") ? (
            <p className="error">
              Tjänstepensionen kan tidigast betalas ut från{" "}
              {Math.max(regler.tidigast, avtalTidigast ?? 0)} års ålder.
            </p>
          ) : null}
          {tjpProblem.includes("for_kort_tid") ? (
            <p className="error">
              Utbetalningstiden är kortare än reglerna tillåter: minst {regler.kortast} år, eller
              minst {regler.kortastTillSlut} år om utbetalningen slutar vid {regler.slutalder}.
            </p>
          ) : null}
          {tjpProblem.includes("sarskilda_villkor") ? (
            <p className="error">
              En så kort utbetalningstid tillåter avtalet bara på särskilda villkor, bland annat att
              du slutar arbeta helt. Kontrollera med ditt pensionsbolag.
            </p>
          ) : null}
          {tjpProblem.includes("for_lang_tid") ? (
            <p className="error">
              Utbetalningstiden är längre än den längsta bestämda tid som avtalets pensionsbolag
              anger.
            </p>
          ) : null}
          <details className="more">
            <summary>Jämför utbetalningstider</summary>
            <KronorField
              id="sj-tjp-kapital"
              label="Tjänstepensionskapital när utbetalningen börjar"
              hint="I dagens penningvärde. Då räknar vi ut ett jämnt belopp för olika utbetalningstider från åldern ovan och visar vad varje tid betyder för planen. Det är en förenklad modell: pensionsbolaget räknar med egna antaganden."
              value={tjpKapital}
              onChange={setTjpKapital}
            />
          </details>
        </fieldset>

        <fieldset>
          <legend>Avkastning per år efter inflation</legend>
          <p className="hint">
            Tre antaganden som du kan ändra. Ingen vet vad avkastningen blir. Avgifter på ditt
            sparande är inte med i uträkningen, så dra av dem från avkastningen.{" "}
            {RETURN_SOURCE.text}{" "}
            <a href={RETURN_SOURCE.url} target="_blank" rel="noopener noreferrer">
              {RETURN_SOURCE.title}
            </a>
          </p>
          <div className="grid-3">
            {RETURN_ASSUMPTIONS.map((assumption, index) => (
              <div className="field" key={assumption.label}>
                <label htmlFor={`sj-r${String(index)}`}>{assumption.label}</label>
                <div className="input-kr pct">
                  <input
                    id={`sj-r${String(index)}`}
                    inputMode="decimal"
                    value={returns[index] ?? ""}
                    aria-invalid={
                      parsePercent(returns[index] ?? "") === undefined ? true : undefined
                    }
                    onChange={(event) => {
                      setReturns((current) =>
                        current.map((old, i) => (i === index ? event.target.value : old)),
                      );
                    }}
                  />
                  <span aria-hidden="true">%</span>
                </div>
              </div>
            ))}
          </div>
        </fieldset>

        <div className="field">
          <label htmlFor="sj-fall">Börsfall det år du slutar arbeta</label>
          <p className="hint">
            Valfritt. Skriv hur många procent sparandet tappar i värde det året, så visas också vad
            det betyder för planen.
          </p>
          <div className="input-kr pct">
            <input
              id="sj-fall"
              inputMode="decimal"
              value={fall}
              onChange={(event) => {
                setFall(event.target.value);
              }}
            />
            <span aria-hidden="true">%</span>
          </div>
        </div>
        <SelectField
          id="sj-horizon"
          label="Pengarna ska räcka till och med"
          hint="Du väljer själv hur länge planen ska hålla."
          value={horizon}
          onChange={setHorizon}
        >
          {HORIZONS.map((h) => (
            <option key={h} value={h}>
              {h} års ålder
            </option>
          ))}
        </SelectField>
      </form>

      <section className="result" aria-live="polite">
        <h2>När håller planen?</h2>
        {input === null ||
        outcome === null ||
        shown === null ||
        middle === undefined ||
        stopAge === null ? (
          <p className="empty">
            Fyll i födelseår, lön, sparande, kapital, utgifter och kommun så räknas planen ut här.
            Pensionerna kan du lägga till efter hand.
          </p>
        ) : (
          <>
            <p className="headline">
              {ages.length === 0
                ? "Ingen ålder upp till 75"
                : Math.min(...ages) === Math.max(...ages) && ages.length === 3
                  ? `${String(ages[0])} år`
                  : `${String(Math.min(...ages))} till ${ages.length < 3 ? "över 75" : String(Math.max(...ages))} år`}
              <span>
                tidigaste ålder att sluta arbeta då pengarna räcker, beroende på avkastning
              </span>
            </p>
            <ul className="scenarios">
              {outcome.earliest.map((age, index) => (
                <li key={labels[index]}>
                  <span>
                    {labels[index]} ({returns[index]} % per år)
                  </span>
                  <strong>
                    {age === null ? `räcker inte före ${String(LATEST_STOP)}` : `${String(age)} år`}
                  </strong>
                </li>
              ))}
            </ul>
            {outcome.earliestWithFall !== null ? (
              <>
                <h3>Om börsen faller {fall.trim()} % det år du slutar</h3>
                <ul className="scenarios">
                  {outcome.earliestWithFall.map((age, index) => (
                    <li key={labels[index]}>
                      <span>
                        {labels[index]} ({returns[index]} % per år övriga år)
                      </span>
                      <strong>
                        {age === null
                          ? `räcker inte före ${String(LATEST_STOP)}`
                          : `${String(age)} år`}
                      </strong>
                    </li>
                  ))}
                </ul>
                <p className="assumption">
                  Tidigaste ålder om allt sparande tappar så mycket i värde precis när du slutar
                  arbeta och sedan växer som i antagandet. Diagrammen nedan visar planen med det
                  fallet.
                </p>
              </>
            ) : null}

            <SelectField
              id="sj-stop"
              label="Visa planen om du slutar arbeta vid"
              value={String(stopAge)}
              onChange={(v) => {
                setStopChoice(Number(v));
                setSelected(0);
              }}
            >
              {Array.from(
                { length: LATEST_STOP - input.alderNu + 1 },
                (_, i) => input.alderNu + i,
              ).map((age) => (
                <option key={age} value={age}>
                  {age} år
                </option>
              ))}
            </SelectField>

            <h3>Var pengarna kommer ifrån varje år ({labels[1]?.toLowerCase()} avkastning)</h3>
            <BridgeChart
              rows={middle.result.ar.map(chartRow)}
              selected={selected}
              onSelect={setSelected}
            />
            <div className="field year-picker">
              <label htmlFor="sj-year">
                Visa år: {row?.ar}, {row?.alder} år
              </label>
              <input
                id="sj-year"
                type="range"
                min={0}
                max={middle.result.ar.length - 1}
                step={1}
                value={Math.min(selected, middle.result.ar.length - 1)}
                onChange={(event) => {
                  setSelected(Number(event.target.value));
                }}
              />
            </div>
            {middle.result.haller ? null : (
              <p className="assumption">
                Med {labels[1]?.toLowerCase()} avkastning räcker inte pengarna från år{" "}
                {middle.result.forstaUnderskottAr}. De åren är markerade som underskott.
              </p>
            )}

            {row !== undefined && rowTrace !== undefined ? (
              <>
                <h3>
                  År {row.ar}, {row.alder} år
                </h3>
                <dl className="rows">
                  <div className="row">
                    <dt>{row.arbetar ? "Lön" : "Pension"} före skatt</dt>
                    <dd>{formatKr(row.arbetar ? row.lon : row.pension)}</dd>
                  </div>
                  <div className="row">
                    <dt>Skatt och avgifter</dt>
                    <dd>− {formatKr(row.skatt)}</dd>
                  </div>
                  <div className="row">
                    <dt>Skatt på sparandet</dt>
                    <dd>− {formatKr(row.kapitalskatt)}</dd>
                  </div>
                  {row.skattereduktionKapital > 0 ? (
                    <div className="row">
                      <dt>Skattereduktion för underskott av kapital</dt>
                      <dd>{formatKr(row.skattereduktionKapital)}</dd>
                    </div>
                  ) : null}
                  <div className="row">
                    <dt>Uttag ur sparandet, inklusive skatt på det</dt>
                    <dd>{formatKr(row.uttag)}</dd>
                  </div>
                  <div className="row">
                    <dt>Nytt sparande, efter skatten på sparandet</dt>
                    <dd>{formatKr(row.insattning)}</dd>
                  </div>
                  <div className="row strong">
                    <dt>Sparande vid årets slut</dt>
                    <dd>{formatWholeKr(row.tillgangarVidAretsSlut)}</dd>
                  </div>
                </dl>
                <p className="hint">
                  Välj år med reglaget ovan, eller peka på ett år i diagrammet.
                </p>
                <TraceView trace={rowTrace.steps ?? []} year={regelAr} />
              </>
            ) : null}

            <h3>Sparandets värde med de tre antagandena</h3>
            <BalanceChart
              scenarios={shown.map((s, index) => ({
                label: labels[index] ?? "",
                rows: s.result.ar.map(chartRow),
              }))}
            />

            {comparison !== null ? (
              <>
                <h3>Utbetalningstider för tjänstepensionen</h3>
                <div className="table-wrap">
                  <table className="years">
                    <thead>
                      <tr>
                        <th>Tid</th>
                        <th>Per månad före skatt</th>
                        <th>Skatt under hela planen</th>
                        <th>Sparande kvar vid planens slut</th>
                        <th>Pengarna räcker</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comparison.map((c) => (
                        <tr key={c.ar}>
                          <td>{c.ar} år</td>
                          <td>
                            {formatWholeKr(multiplyDivideOre(c.beloppPerAr, 1, MONTHS, "floor"))}
                          </td>
                          <td>{formatWholeKr(c.summaSkatt)}</td>
                          <td>{formatWholeKr(c.tillgangarVidPlanensSlut)}</td>
                          <td>{c.haller ? "Ja" : `Nej, från ${String(c.forstaUnderskottAr)}`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="assumption">
                  Jämförelsen ersätter beloppet per månad som du har angett för tjänstepensionen.
                  Varje rad är samma plan med kapitalet utbetalt som ett jämnt belopp under den
                  tiden, med {labels[1]?.toLowerCase()} avkastning på det som är kvar och utan
                  avdrag för avgifter och avkastningsskatt. Skatten är inkomstskatt och skatt på
                  sparandet sammanlagt för alla år i planen. En längre tid låter kapitalet växa
                  längre, vilket ger både mer pension och mer skatt, så jämför skatten tillsammans
                  med vad som blir kvar. Raderna är ordnade efter tid och ingen av dem är en
                  rekommendation.
                </p>
              </>
            ) : null}

            {orders !== null ? (
              <>
                <h3>Olika ordning att ta ut sparandet i</h3>
                <div className="table-wrap">
                  <table className="years">
                    <thead>
                      <tr>
                        <th>Ordning</th>
                        <th>Skatt under hela planen</th>
                        <th>Skatt kvar att betala på vinst</th>
                        <th>Kvar vid planens slut efter den skatten</th>
                        <th>Pengarna räcker</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((o) => (
                        <tr key={o.ordning.join()}>
                          <td>{orderLabel(o.ordning)}</td>
                          <td>{formatWholeKr(o.summaSkatt)}</td>
                          <td>{formatWholeKr(o.latentSkatt)}</td>
                          <td>{formatWholeKr(o.tillgangarEfterLatentSkatt)}</td>
                          <td>{o.haller ? "Ja" : `Nej, från ${String(o.forstaUnderskottAr)}`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="assumption">
                  Samma plan med {labels[1]?.toLowerCase()} avkastning och utan börsfall, där bara
                  ordningen skiljer. Skatten under planen är inkomstskatt och skatt på sparandet
                  sammanlagt för alla år. Den som låter det vanliga kontot stå orört betalar mindre
                  skatt under planen men har vinst kvar som beskattas när den säljs, så jämför det
                  som är kvar efter den skatten. En plan där pengarna inte räcker betalar mindre
                  skatt bara för att utgifterna inte kunde betalas. Raderna står i en fast ordning
                  och ingen av dem är en rekommendation.
                </p>
              </>
            ) : null}

            <details className="trace">
              <summary>Visa alla år som tabell</summary>
              <div className="table-wrap">
                <table className="years">
                  <thead>
                    <tr>
                      <th>Ålder</th>
                      <th>Inkomst efter skatt</th>
                      <th>Uttag</th>
                      <th>Underskott</th>
                      {labels.map((label) => (
                        <th key={label}>Sparande, {label.toLowerCase()}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {middle.result.ar.map((r, index) => (
                      <tr key={r.ar}>
                        <td>{r.alder}</td>
                        <td>{formatKr(r.inkomstEfterSkatt)}</td>
                        <td>{formatKr(r.uttag)}</td>
                        <td>{formatKr(r.underskott)}</td>
                        {shown.map((s, i) => (
                          <td key={labels[i]}>
                            {formatWholeKr(s.result.ar[index]?.tillgangarVidAretsSlut ?? ore(0))}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            <p className="assumption">
              Så här räknar vi: alla belopp är i dagens penningvärde. Varje år beskattas med
              reglerna för inkomståret {regelAr}, som antas gälla oförändrade. Lön, sparande och
              utgifter är lika stora varje år. Uttag görs i början av året, och pension som inte går
              åt sparas. Säljer du från ett vanligt konto med förlust, till exempel efter ett
              börsfall, räknas förlusten av enligt skattereglerna. Verkligheten avviker: regler
              ändras, avkastningen varierar från år till år och pensionsprognoser är osäkra.
            </p>
            <Disclaimer />
          </>
        )}
      </section>
    </div>
  );
}
