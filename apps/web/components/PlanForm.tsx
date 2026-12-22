"use client";

import {
  kommuner,
  kontrolleraUttag,
  pensionsaldrar,
  tidigasteAlderEnligtAvtal,
  TJANSTEPENSIONSAVTAL,
  type Avtal,
} from "@frihetsplan/rules";
import type { Konto } from "@frihetsplan/sim";
import { useMemo, useState, type ReactNode } from "react";
import { KronorField, SelectField } from "@/components/fields";
import { RETURN_ASSUMPTIONS, RETURN_SOURCE } from "@/lib/assumptions";
import { riktalderFor, utgifterIdag } from "@/lib/forslag";
import { titleCase } from "@/lib/format";
import {
  HORISONTER,
  MAX_HANDELSER,
  MAX_PENSIONER,
  ORDNINGAR,
  parseAlder,
  parseProcent,
  SENASTE_SLUTALDER,
  tomHandelse,
  tomPension,
  tomPerson,
  type HandelseData,
  type PensionData,
  type Pensionstyp,
  type PersonData,
  type PlanData,
  MAX_UTGIFTSANDRINGAR,
  tomUtgiftsandring,
  type UtgiftsandringData,
} from "@/lib/plan";

const KONTO: Record<Konto, string> = {
  isk: "ISK",
  kf: "kapitalförsäkring",
  af: "vanligt konto",
};
const PENSION: Record<Pensionstyp, string> = {
  allman: "Allmän pension",
  tjanstepension: "Tjänstepension",
  privat: "Privat pension",
};

function ordningText(ordning: string): string {
  const text = ordning
    .split(",")
    .map((k) => (k === "isk" || k === "kf" || k === "af" ? KONTO[k] : k))
    .join(", sedan ");
  return text.charAt(0).toLocaleUpperCase("sv") + text.slice(1);
}

/** Whether the age at which the person's saving stops has already been reached. */
function sparandetSlut(person: PersonData, regelAr: number): boolean {
  const alder = parseAlder(person.sparaTill ?? "");
  const fodd = /^\d{4}$/.test(person.fodelsear.trim()) ? Number(person.fodelsear.trim()) : null;
  return alder !== undefined && fodd !== null && alder <= regelAr - fodd;
}

function TextField(props: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  suffix?: string;
  maxLength?: number;
  invalid?: boolean;
}) {
  const input = (
    <input
      id={props.id}
      inputMode={props.suffix === "%" ? "decimal" : "numeric"}
      {...(props.maxLength === undefined ? {} : { maxLength: props.maxLength })}
      value={props.value}
      aria-invalid={props.invalid ? true : undefined}
      onChange={(event) => {
        props.onChange(event.target.value);
      }}
    />
  );
  return (
    <div className="field">
      <label htmlFor={props.id}>{props.label}</label>
      {props.hint ? <p className="hint">{props.hint}</p> : null}
      {props.suffix ? (
        <div className={`input-kr${props.suffix === "%" ? " pct" : ""}`}>
          {input}
          <span aria-hidden="true">{props.suffix}</span>
        </div>
      ) : (
        input
      )}
    </div>
  );
}

/**
 * Help for a field that people often cannot answer straight away: where the figure is found,
 * and a starting point when one can be worked out from what is already typed.
 */
function Vetinte(props: { children: ReactNode; forslag?: { text: string; anvand: () => void } }) {
  return (
    <details className="dontknow">
      <summary>Vet du inte?</summary>
      <p>{props.children}</p>
      {props.forslag ? (
        <button type="button" className="secondary" onClick={props.forslag.anvand}>
          {props.forslag.text}
        </button>
      ) : null}
    </details>
  );
}

const PENSIONSHJALP: Record<Pensionstyp, string> = {
  allman:
    "Din prognos finns hos Pensionsmyndigheten och på minPension, som belopp per månad före skatt för den ålder du väljer att ta ut pensionen från. Ta beloppet i dagens penningvärde.",
  tjanstepension:
    "Prognosen finns på minPension eller hos det bolag som förvaltar din tjänstepension. Har du flera tjänstepensioner med olika tider lägger du till en rad för varje. Väljer du avtal kontrolleras åldrarna mot avtalets regler.",
  privat:
    "Beloppet står hos det bolag där du har pensionsförsäkringen eller ditt IPS, och ofta också på minPension. Privat pensionssparande betalas oftast ut under ett visst antal år: fyll i både från och till.",
};

function PensionRad(props: {
  id: string;
  regelAr: number;
  fodelsear: number | undefined;
  pension: PensionData;
  onChange: (pension: PensionData) => void;
  onRemove: () => void;
}) {
  const { id, regelAr, fodelsear, pension, onChange } = props;
  const fran = parseAlder(pension.franAlder);
  const till = parseAlder(pension.tillAlder);
  const aldrar = fodelsear === undefined ? null : pensionsaldrar(fodelsear);
  const problem =
    pension.typ === "allman" || fran === undefined
      ? []
      : kontrolleraUttag(regelAr, {
          franAlder: fran,
          ar: till !== undefined && till > fran ? till - fran : null,
          ...(pension.avtal === "" ? {} : { avtal: pension.avtal }),
          ...(fodelsear === undefined ? {} : { fodelsear }),
        });
  const avtalTidigast =
    pension.avtal === "" ? null : tidigasteAlderEnligtAvtal(pension.avtal, fodelsear);
  const forTidigt =
    pension.typ === "allman" &&
    aldrar !== null &&
    fran !== undefined &&
    fran < aldrar.tidigastUttag;
  return (
    <fieldset>
      <legend>{PENSION[pension.typ]}</legend>
      {pension.typ === "allman" && aldrar !== null ? (
        <p className="hint">
          För dig som är född {fodelsear} kan allmän pension tas ut tidigast vid{" "}
          {aldrar.tidigastUttag} år
          {aldrar.tidigastUttagBeslutad ? "" : " enligt Pensionsmyndighetens prognos"}. Riktåldern
          är {aldrar.riktalder} år.
        </p>
      ) : null}
      {pension.typ === "tjanstepension" ? (
        <SelectField
          id={`${id}-avtal`}
          label="Avtal"
          hint="Valfritt. Då kontrolleras åldrar och tider mot avtalets regler."
          value={pension.avtal}
          onChange={(value) => {
            onChange({ ...pension, avtal: value as "" | Avtal });
          }}
        >
          <option value="">Annat eller vet inte</option>
          {Object.entries(TJANSTEPENSIONSAVTAL).map(([key, avtal]) => (
            <option key={key} value={key}>
              {avtal.namn}
            </option>
          ))}
        </SelectField>
      ) : null}
      <div className="grid-3">
        <TextField
          id={`${id}-fran`}
          label="Från ålder"
          maxLength={3}
          value={pension.franAlder}
          onChange={(franAlder) => {
            onChange({ ...pension, franAlder });
          }}
        />
        <TextField
          id={`${id}-till`}
          label="Till ålder"
          maxLength={3}
          value={pension.tillAlder}
          onChange={(tillAlder) => {
            onChange({ ...pension, tillAlder });
          }}
        />
        <KronorField
          id={`${id}-belopp`}
          label="Per månad före skatt"
          value={pension.perManad}
          onChange={(perManad) => {
            onChange({ ...pension, perManad });
          }}
        />
      </div>
      <p className="hint">Lämna "Till ålder" tomt om pensionen är livsvarig.</p>
      <Vetinte
        {...(pension.typ === "allman" && aldrar !== null && pension.franAlder.trim() === ""
          ? {
              forslag: {
                text: `Använd riktåldern, ${String(aldrar.riktalder)} år, som startålder`,
                anvand: () => {
                  onChange({ ...pension, franAlder: String(aldrar.riktalder) });
                },
              },
            }
          : {})}
      >
        {PENSIONSHJALP[pension.typ]}
      </Vetinte>
      {forTidigt ? (
        <p className="error">
          Allmän pension kan inte tas ut före {aldrar.tidigastUttag} år för dig som är född{" "}
          {fodelsear}.
        </p>
      ) : null}
      {problem.includes("for_tidigt") ? (
        <p className="error">
          {avtalTidigast !== null
            ? `Enligt avtalet kan pensionen tas ut tidigast vid ${String(avtalTidigast)} år.`
            : "Pensionen kan inte tas ut så tidigt enligt skattereglerna."}
        </p>
      ) : null}
      {problem.includes("for_kort_tid") ? (
        <p className="error">Utbetalningstiden är kortare än reglerna tillåter.</p>
      ) : null}
      {problem.includes("for_lang_tid") ? (
        <p className="error">Utbetalningstiden är längre än avtalet tillåter.</p>
      ) : null}
      {problem.includes("sarskilda_villkor") ? (
        <p className="hint">
          Avtalet har särskilda villkor för det här uttaget. Kontrollera med din pensionsförvaltare.
        </p>
      ) : null}
      <button type="button" className="link" onClick={props.onRemove}>
        Ta bort {PENSION[pension.typ].toLocaleLowerCase("sv")}
      </button>
    </fieldset>
  );
}

type Satt = (patch: Partial<PersonData>) => void;

const HANDELSE = { in: "Pengar in", ut: "Pengar ut" } as const;

/** One-off amounts: money that comes in or goes out in one given year. */
function Handelser(props: {
  rader: readonly HandelseData[];
  flera: boolean;
  set: (rader: readonly HandelseData[]) => void;
}) {
  const { rader, flera, set } = props;
  const laggTill = (typ: HandelseData["typ"]) => {
    const used = new Set(rader.map((x) => x.id));
    let n = 1;
    while (used.has(`h${String(n)}`)) n += 1;
    set([...rader, tomHandelse(`h${String(n)}`, typ)]);
  };
  const andra = (id: string, patch: Partial<HandelseData>) => {
    set(rader.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  };
  return (
    <fieldset>
      <legend>Engångsbelopp</legend>
      <p className="hint">
        Valfritt. Pengar som kommer in eller går ut ett visst år, till exempel ett arv, en såld
        bostad eller ett större köp. Skriv beloppet efter skatt och i dagens penningvärde. Planen
        räknar ingen skatt på själva händelsen. Pengar in täcker först det som hushållet behöver
        samma år.{" "}
        {flera
          ? "Resten sätts in på den första personens konto."
          : "Resten sätts in på det konto du sparar på."}
      </p>
      {rader.map((x) => (
        <fieldset className="pension" key={x.id}>
          <legend>{HANDELSE[x.typ]}</legend>
          <div className="grid-3">
            <TextField
              id={`plan-${x.id}-ar`}
              label="År"
              maxLength={4}
              value={x.ar}
              invalid={x.ar.trim() !== "" && !/^\d{4}$/.test(x.ar.trim())}
              onChange={(ar) => {
                andra(x.id, { ar });
              }}
            />
            <KronorField
              id={`plan-${x.id}-belopp`}
              label="Belopp efter skatt"
              value={x.belopp}
              onChange={(belopp) => {
                andra(x.id, { belopp });
              }}
            />
            <div className="field">
              <label htmlFor={`plan-${x.id}-namn`}>Vad det gäller</label>
              <input
                id={`plan-${x.id}-namn`}
                maxLength={60}
                value={x.namn}
                onChange={(event) => {
                  andra(x.id, { namn: event.target.value });
                }}
              />
            </div>
          </div>
          <button
            type="button"
            className="link"
            onClick={() => {
              set(rader.filter((r) => r.id !== x.id));
            }}
          >
            Ta bort {HANDELSE[x.typ].toLocaleLowerCase("sv")}
          </button>
        </fieldset>
      ))}
      {rader.length < MAX_HANDELSER ? (
        <p className="add-row">
          Lägg till:
          {(["in", "ut"] as const).map((typ) => (
            <button
              key={typ}
              type="button"
              className="link"
              onClick={() => {
                laggTill(typ);
              }}
            >
              {HANDELSE[typ].toLocaleLowerCase("sv")}
            </button>
          ))}
        </p>
      ) : null}
    </fieldset>
  );
}

const ANDRING = { mindre: "Utgifterna minskar", mer: "Utgifterna ökar" } as const;

/** Lasting changes in the spending from a given year: a mortgage paid off, children moving out. */
function Utgiftsandringar(props: {
  rader: readonly UtgiftsandringData[];
  set: (rader: readonly UtgiftsandringData[]) => void;
}) {
  const { rader, set } = props;
  const laggTill = (typ: UtgiftsandringData["typ"]) => {
    const used = new Set(rader.map((x) => x.id));
    let n = 1;
    while (used.has(`u${String(n)}`)) n += 1;
    set([...rader, tomUtgiftsandring(`u${String(n)}`, typ)]);
  };
  const andra = (id: string, patch: Partial<UtgiftsandringData>) => {
    set(rader.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  };
  return (
    <fieldset>
      <legend>Utgifter som ändras</legend>
      <p className="hint">
        Valfritt. Om utgifterna blir lägre eller högre från ett visst år och framåt, till exempel
        när bolånet är betalt, när barnen flyttar hemifrån eller vid en flytt. Skriv ändringen per
        månad i dagens penningvärde. Den gäller från det året och alla år efter, och räknas från det
        år någon i hushållet har slutat arbeta. En ändring som redan har börjat gäller från planens
        första år.
      </p>
      {rader.map((x) => (
        <fieldset className="pension" key={x.id}>
          <legend>{ANDRING[x.typ]}</legend>
          <div className="grid-3">
            <TextField
              id={`plan-${x.id}-ar`}
              label="Från år"
              maxLength={4}
              value={x.ar}
              invalid={x.ar.trim() !== "" && !/^\d{4}$/.test(x.ar.trim())}
              onChange={(ar) => {
                andra(x.id, { ar });
              }}
            />
            <KronorField
              id={`plan-${x.id}-belopp`}
              label={x.typ === "mindre" ? "Minskar med, per månad" : "Ökar med, per månad"}
              value={x.belopp}
              onChange={(belopp) => {
                andra(x.id, { belopp });
              }}
            />
            <div className="field">
              <label htmlFor={`plan-${x.id}-namn`}>Vad det gäller</label>
              <input
                id={`plan-${x.id}-namn`}
                maxLength={60}
                value={x.namn}
                onChange={(event) => {
                  andra(x.id, { namn: event.target.value });
                }}
              />
            </div>
          </div>
          <button
            type="button"
            className="link"
            onClick={() => {
              set(rader.filter((r) => r.id !== x.id));
            }}
          >
            Ta bort ändringen
          </button>
        </fieldset>
      ))}
      {rader.length < MAX_UTGIFTSANDRINGAR ? (
        <p className="add-row">
          Lägg till:
          {(["mindre", "mer"] as const).map((typ) => (
            <button
              key={typ}
              type="button"
              className="link"
              onClick={() => {
                laggTill(typ);
              }}
            >
              {ANDRING[typ].toLocaleLowerCase("sv")}
            </button>
          ))}
        </p>
      ) : null}
    </fieldset>
  );
}

function fodelsearAv(person: PersonData): number | undefined {
  return /^\d{4}$/.test(person.fodelsear.trim()) ? Number(person.fodelsear.trim()) : undefined;
}

/** The pensions of one person: any number of rows, added and removed. */
function Pensioner(props: { id: string; regelAr: number; person: PersonData; set: Satt }) {
  const { id, regelAr, person, set } = props;
  // A removed row that had something in it can be brought back until the next change.
  const [borttagen, setBorttagen] = useState<{ rad: PensionData; plats: number } | null>(null);
  const laggTill = (typ: Pensionstyp) => {
    const used = new Set(person.pensioner.map((p) => p.id));
    let n = 1;
    while (used.has(`p${String(n)}`)) n += 1;
    set({ pensioner: [...person.pensioner, tomPension(`p${String(n)}`, typ)] });
  };
  return (
    <>
      {person.pensioner.map((pension) => (
        <PensionRad
          key={pension.id}
          id={`${id}-${pension.id}`}
          regelAr={regelAr}
          fodelsear={fodelsearAv(person)}
          pension={pension}
          onChange={(next) => {
            set({ pensioner: person.pensioner.map((p) => (p.id === next.id ? next : p)) });
          }}
          onRemove={() => {
            const ifylld = [pension.franAlder, pension.tillAlder, pension.perManad].some(
              (v) => v.trim() !== "",
            );
            setBorttagen(
              ifylld ? { rad: pension, plats: person.pensioner.indexOf(pension) } : null,
            );
            set({ pensioner: person.pensioner.filter((p) => p.id !== pension.id) });
          }}
        />
      ))}
      {borttagen && !person.pensioner.some((p) => p.id === borttagen.rad.id) ? (
        <p className="hint" role="status">
          {PENSION[borttagen.rad.typ]} togs bort.{" "}
          <button
            type="button"
            className="link"
            onClick={() => {
              const rader = [...person.pensioner];
              rader.splice(borttagen.plats, 0, borttagen.rad);
              set({ pensioner: rader });
              setBorttagen(null);
            }}
          >
            Ångra
          </button>
        </p>
      ) : null}
      {person.pensioner.length < MAX_PENSIONER ? (
        <p className="add-row">
          Lägg till:
          {(["allman", "tjanstepension", "privat"] as const)
            .filter((typ) => typ !== "allman" || !person.pensioner.some((p) => p.typ === "allman"))
            .map((typ) => (
              <button
                key={typ}
                type="button"
                className="link"
                onClick={() => {
                  laggTill(typ);
                }}
              >
                {PENSION[typ].toLocaleLowerCase("sv")}
              </button>
            ))}
        </p>
      ) : null}
    </>
  );
}

/**
 * The plan form, in the order a first estimate needs it: who and when, then wages and savings.
 * Pensions and the finer settings follow, folded away, because a plan can be calculated
 * without them and the result says what is missing.
 */
export function PlanForm(props: {
  regelAr: number;
  plan: PlanData;
  onChange: (plan: PlanData) => void;
}) {
  const { regelAr, plan, onChange } = props;
  const kommunList = useMemo(() => kommuner(regelAr), [regelAr]);
  const flera = plan.personer.length > 1;
  const idag = useMemo(() => utgifterIdag(plan, regelAr), [plan, regelAr]);
  const set = (patch: Partial<PlanData>) => {
    onChange({ ...plan, ...patch });
  };
  const personer = plan.personer.map((person, index) => ({
    person,
    id: `plan-p${String(index + 1)}`,
    namn: flera ? `Person ${String(index + 1)}` : "",
    set: (patch: Partial<PersonData>) => {
      set({
        personer: plan.personer.map((p, i) => (i === index ? { ...p, ...patch } : p)),
      });
    },
  }));
  const ifylldaPensioner = plan.personer.reduce(
    (n, p) => n + p.pensioner.filter((x) => x.perManad.trim() !== "").length,
    0,
  );

  return (
    <form
      className="inputs"
      id="uppgifter"
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      <fieldset>
        <legend>1. {flera ? "Ert hushåll" : "Ditt hushåll"}</legend>
        <SelectField
          id="plan-antal"
          label="Planen gäller"
          value={flera ? "2" : "1"}
          onChange={(v) => {
            const [first = tomPerson(), second = tomPerson()] = plan.personer;
            set({ personer: v === "2" ? [first, second] : [first] });
          }}
        >
          <option value="1">En person</option>
          <option value="2">Två personer med gemensam ekonomi</option>
        </SelectField>
        {personer.map(({ person, id, namn, set: satt }) => (
          <div className="grid-2" key={id}>
            <TextField
              id={`${id}-born`}
              label={namn ? `${namn}, födelseår` : "Födelseår"}
              maxLength={4}
              value={person.fodelsear}
              onChange={(v) => {
                satt({ fodelsear: v });
              }}
            />
            <TextField
              id={`${id}-sluta`}
              label="Slutar arbeta vid"
              suffix="år"
              maxLength={2}
              value={person.slutaVid}
              onChange={(v) => {
                satt({ slutaVid: v });
              }}
            />
          </div>
        ))}
        <p className="hint">
          Åldern då lönen upphör, senast {SENASTE_SLUTALDER}. Resultatet visar också det tidigaste
          år som håller.
        </p>
        {personer.map(({ person, id, namn, set: satt }) => {
          const rikt = riktalderFor(person.fodelsear);
          return person.slutaVid.trim() === "" && rikt !== null ? (
            <Vetinte
              key={id}
              forslag={{
                text: `Börja med riktåldern, ${String(rikt)} år${namn ? `, för ${namn.toLocaleLowerCase("sv")}` : ""}`,
                anvand: () => {
                  satt({ slutaVid: String(rikt) });
                },
              }}
            >
              Skriv en ålder att pröva. Riktåldern är den ålder som pensionssystemet utgår från för
              ditt födelseår. Resultatet visar sedan det tidigaste år som håller, så åldern här
              behöver inte vara rätt från början.
            </Vetinte>
          ) : null;
        })}
        <SelectField
          id="plan-kommun"
          label="Kommun"
          {...(flera ? { hint: "Planen räknar med att ni bor i samma kommun." } : {})}
          value={plan.kommun}
          onChange={(v) => {
            set({ kommun: v });
          }}
        >
          <option value="">Välj kommun</option>
          {kommunList.map((k) => (
            <option key={k.kod} value={k.kod}>
              {titleCase(k.namn)}
            </option>
          ))}
        </SelectField>
        <KronorField
          id="plan-utgifter"
          label={
            flera
              ? "Hushållets utgifter per månad som pensionärer"
              : "Utgifter per månad när du slutat arbeta"
          }
          hint="Allt att leva på efter skatt, i dagens penningvärde."
          value={plan.utgifter}
          onChange={(v) => {
            set({ utgifter: v });
          }}
        />
        <Vetinte
          {...(idag !== null
            ? {
                forslag: {
                  text: `Använd ${idag.toLocaleString("sv-SE")} kr`,
                  anvand: () => {
                    set({ utgifter: String(idag) });
                  },
                },
              }
            : {})}
        >
          {idag !== null
            ? `En utgångspunkt är det ${flera ? "ni" : "du"} lever på i dag: lön efter skatt minus sparande är ${idag.toLocaleString("sv-SE")} kr per månad med det som är ifyllt. Utgifterna kan bli både högre och lägre utan arbete, så ändra beloppet efter hur ${flera ? "ni" : "du"} tror att det blir.`
            : `En utgångspunkt är det ${flera ? "ni" : "du"} lever på i dag: lön efter skatt minus sparande. Fyll i födelseår, kommun och lön, så räknas beloppet ut här.`}
        </Vetinte>
      </fieldset>

      <fieldset>
        <legend>2. Lön och sparande</legend>
        {personer.map(({ person, id, namn, set: satt }) => (
          <div className="person" key={id}>
            {namn ? <h3>{namn}</h3> : null}
            <KronorField
              id={`${id}-lon`}
              label="Lön före skatt per månad"
              value={person.lon}
              onChange={(v) => {
                satt({ lon: v });
              }}
            />
            <KronorField
              id={`${id}-spar`}
              label="Sparande per månad"
              value={person.sparande}
              onChange={(v) => {
                satt({ sparande: v });
              }}
            />
            <details className="optional-field" open={(person.sparaTill ?? "").trim() !== ""}>
              <summary>Slutar du spara innan du slutar arbeta?</summary>
              <TextField
                id={`${id}-spartill`}
                label="Slutar spara vid"
                hint={
                  sparandetSlut(person, regelAr)
                    ? "Den åldern är redan nådd, så inget månadssparande räknas i planen."
                    : "Lämna tomt om sparandet fortsätter så länge lönen gör det. Med en ålder här räknas månadssparandet till året innan, medan lönen fortsätter. Det kallas ibland Coast FIRE."
                }
                value={person.sparaTill ?? ""}
                onChange={(v) => {
                  satt({ sparaTill: v });
                }}
                suffix="år"
                maxLength={3}
              />
            </details>
            <KronorField
              id={`${id}-isk`}
              label="Sparat på investeringssparkonto i dag"
              hint="Kapitalförsäkring och vanligt fondkonto lägger du till längre ned."
              value={person.isk}
              onChange={(v) => {
                satt({ isk: v });
              }}
            />
            <Vetinte>
              Värdet står hos din bank eller nätmäklare, som kontots totala värde i dag. Har du
              flera investeringssparkonton lägger du ihop dem. Sparkonto med ränta räknas inte med
              här.
            </Vetinte>
          </div>
        ))}
        <p className="hint">
          Så länge alla i hushållet arbetar används det månadssparande som står här, fram till den
          ålder då sparandet upphör om en sådan är ifylld. Utgifterna styr hur mycket som behövs när
          lönen upphör.
        </p>
      </fieldset>

      <details className="more" id="plan-pensioner">
        <summary>
          3. Pensioner
          <span className="summary-note">
            {ifylldaPensioner === 0
              ? "Inga ifyllda än. Planen räknas utan dem tills du lägger till dem."
              : `${String(ifylldaPensioner)} ${ifylldaPensioner === 1 ? "ifylld" : "ifyllda"}`}
          </span>
        </summary>
        <p className="hint">
          Belopp per månad före skatt i dagens penningvärde, från prognosen hos Pensionsmyndigheten
          eller minPension. En pension utan belopp räknas inte med.
        </p>
        {personer.map(({ person, id, namn, set: satt }) => (
          <div className="person" key={id}>
            {namn ? <h3>{namn}</h3> : null}
            <Pensioner id={id} regelAr={regelAr} person={person} set={satt} />
          </div>
        ))}
      </details>

      <details className="more" id="plan-mer">
        <summary>
          4. Fler konton och antaganden
          <span className="summary-note">
            Avkastning {plan.avkastning.join(", ")} %, avgift {plan.avgift} %, till {plan.horisont}{" "}
            års ålder
          </span>
        </summary>
        {personer.map(({ person, id, namn, set: satt }) => (
          <div className="person" key={id}>
            {namn ? <h3>{namn}</h3> : null}
            <KronorField
              id={`${id}-kf`}
              label="Kapitalförsäkring, värde i dag"
              value={person.kf}
              onChange={(v) => {
                satt({ kf: v });
              }}
            />
            <KronorField
              id={`${id}-af`}
              label="Fonder på vanligt konto, värde i dag"
              hint="Ett fondkonto eller en depå där vinsten beskattas vid försäljning."
              value={person.afVarde}
              onChange={(v) => {
                satt({ afVarde: v });
              }}
            />
            <KronorField
              id={`${id}-afk`}
              label="Vad de fonderna kostade att köpa"
              hint="Omkostnadsbeloppet. Lämnas det tomt räknas det som att det inte finns någon vinst."
              value={person.afKostnad}
              onChange={(v) => {
                satt({ afKostnad: v });
              }}
            />
            <Vetinte>
              Banken visar det som anskaffningsvärde eller genomsnittligt anskaffningsvärde (GAV)
              för varje fond. Lägg ihop dem. Skillnaden mot värdet i dag är den vinst som beskattas
              när fonderna säljs.
            </Vetinte>
            <SelectField
              id={`${id}-sparai`}
              label="Sparandet sätts in på"
              value={person.sparaI}
              onChange={(v) => {
                if (v === "isk" || v === "kf" || v === "af") satt({ sparaI: v });
              }}
            >
              <option value="isk">Investeringssparkonto (ISK)</option>
              <option value="kf">Kapitalförsäkring</option>
              <option value="af">Fonder på vanligt konto</option>
            </SelectField>
            <SelectField
              id={`${id}-ordning`}
              label="Ta ut pengar i den här ordningen"
              value={person.ordning}
              onChange={(v) => {
                satt({ ordning: v });
              }}
            >
              {ORDNINGAR.map((o) => (
                <option key={o} value={o}>
                  {ordningText(o)}
                </option>
              ))}
            </SelectField>
          </div>
        ))}
        <TextField
          id="plan-avgift"
          label="Avgift på sparandet per år"
          hint="I procent av sparandet. Den dras från avkastningen."
          suffix="%"
          value={plan.avgift}
          invalid={parseProcent(plan.avgift) === undefined}
          onChange={(v) => {
            set({ avgift: v });
          }}
        />
        <Vetinte>
          Fondens årliga avgift står i fondens faktablad och hos din bank, i procent per år. Har du
          flera fonder väger du ihop dem efter hur mycket du har i varje. Tar banken en avgift för
          själva kontot lägger du till den. Med 0 räknas planen utan avgifter.
        </Vetinte>
        <fieldset>
          <legend>Avkastning per år efter inflation</legend>
          <p className="hint">
            Tre antaganden som du kan ändra. Ingen vet vad avkastningen blir. {RETURN_SOURCE.text}{" "}
            <a href={RETURN_SOURCE.url} target="_blank" rel="noopener noreferrer">
              {RETURN_SOURCE.title}
            </a>
          </p>
          <div className="grid-3">
            {RETURN_ASSUMPTIONS.map((assumption, index) => (
              <TextField
                key={assumption.label}
                id={`plan-r${String(index)}`}
                label={assumption.label}
                suffix="%"
                value={plan.avkastning[index] ?? ""}
                invalid={parseProcent(plan.avkastning[index] ?? "") === undefined}
                onChange={(v) => {
                  const [a, b, c] = plan.avkastning.map((old, i) => (i === index ? v : old));
                  set({ avkastning: [a ?? "", b ?? "", c ?? ""] });
                }}
              />
            ))}
          </div>
        </fieldset>
        <TextField
          id="plan-fall"
          label={
            flera ? "Börsfall det år den första slutar arbeta" : "Börsfall det år du slutar arbeta"
          }
          hint="Valfritt. Hur många procent sparandet tappar i värde det året."
          suffix="%"
          value={plan.borsfall}
          onChange={(v) => {
            set({ borsfall: v });
          }}
        />
        <Utgiftsandringar
          rader={plan.utgiftsandringar ?? []}
          set={(utgiftsandringar) => {
            set({ utgiftsandringar });
          }}
        />
        <Handelser
          rader={plan.handelser ?? []}
          flera={flera}
          set={(handelser) => {
            set({ handelser });
          }}
        />
        <fieldset>
          <legend>Planen genom historien</legend>
          <p className="hint">
            Valfritt. Planen räknas då också igenom med Stockholmsbörsens verkliga avkastning efter
            inflation, en gång för varje historisk period som är lika lång som planen.
          </p>
          <TextField
            id="plan-aktier"
            label="Andel av sparandet i aktier"
            hint="Hela procent, 0 till 100. Samma andel alla år och på alla konton."
            suffix="%"
            maxLength={3}
            value={plan.aktieandel}
            onChange={(v) => {
              set({ aktieandel: v });
            }}
          />
          <TextField
            id="plan-ovrigt"
            label="Avkastning per år efter inflation på resten"
            hint="Till exempel räntefonder eller sparkonto."
            suffix="%"
            value={plan.ovrigAvkastning}
            invalid={parseProcent(plan.ovrigAvkastning) === undefined}
            onChange={(v) => {
              set({ ovrigAvkastning: v });
            }}
          />
          <SelectField
            id="plan-historikmetod"
            label="Hur historien används"
            hint="Historiska perioder är sådant som har hänt. De två andra ger fler förlopp, men ordningen på åren är delvis påhittad, och andelen som håller kan bli en helt annan."
            value={plan.historikmetod ?? "historisk"}
            onChange={(v) => {
              if (v === "historisk" || v === "cirkular" || v === "block") {
                set({ historikmetod: v });
              }
            }}
          >
            <option value="historisk">Historiska perioder, som de var</option>
            <option value="cirkular">Varje år som startår, serien börjar om vid slutet</option>
            <option value="block">Slumpvisa block om tio år ur historien</option>
          </SelectField>
        </fieldset>
        <SelectField
          id="plan-horisont"
          label="Pengarna ska räcka till och med"
          hint={
            flera
              ? "Åldern gäller den yngsta av er."
              : "Du väljer själv hur länge planen ska hålla."
          }
          value={plan.horisont}
          onChange={(v) => {
            set({ horisont: v });
          }}
        >
          {HORISONTER.map((h) => (
            <option key={h} value={h}>
              {h} års ålder
            </option>
          ))}
        </SelectField>
      </details>
    </form>
  );
}
