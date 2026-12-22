"use client";

import { useEffect, useMemo, useState } from "react";
import {
  hallbarhetskarta,
  hogstaUtgifter,
  kapital,
  kopetsKostnad,
  loneutrymme,
  malbild,
  milstolpar,
  spak,
  sparkravForAr,
  sparutrymme,
  STRESS,
  stresstester,
  varianter,
  type Hallbarhetskarta,
  type Loneutrymme,
  type Malbild,
  type Milstolpe,
  type Spak,
  type Sparkrav,
  type Stresstest,
} from "@/lib/malbild";
import { KronorField } from "@/components/fields";
import { RETURN_ASSUMPTIONS } from "@/lib/assumptions";
import { harSparstopp, SPARSTOPP_NOT, tolka, UTGIFTSANDRING_NOT, type PlanData } from "@/lib/plan";
import { hushallMedAvstamning, type Avstamning } from "@/lib/uppfoljning";
import { DEFAULT_YEAR } from "@/lib/years";

/** The sections of the dashboard that these panels are shown in. */
export type Del = "oversikt" | "rapport" | "mal" | "scenarier" | "risk" | "uttag" | "avstamningar";

const kr = (ore: number) => `${Math.round(ore / 100).toLocaleString("sv-SE")} kr`;

/**
 * `text` says what the sum is for, in a way that is true both before and after it is reached.
 * `kvar` is the heading while something is missing. `antagande` names the return assumption
 * the sum was worked out with; the first two are plain sums and have none.
 */
export const MILSTOLPE: Record<
  Milstolpe["id"],
  {
    namn: string;
    text: string;
    kvar: (belopp: string, slutAr: number) => string;
    antagande: string | null;
  }
> = {
  buffert: {
    namn: "Buffert",
    text: "Ett halvårs utgifter på kontona.",
    kvar: (b) => `${b} kvar till en buffert på ett halvårs utgifter`,
    antagande: null,
  },
  ett_ar: {
    namn: "Ett års frihet",
    text: "Ett års utgifter på kontona.",
    kvar: (b) => `${b} kvar till ett års utgifter på kontona`,
    antagande: null,
  },
  utan_insattningar: {
    namn: "Utan fler insättningar",
    text: "Summan som gör att planen håller utan fler insättningar, om du arbetar som planerat och lönen täcker utgifterna till dess. Kallas ibland Coast FIRE. Den betyder inte att du kan sluta arbeta i dag.",
    kvar: (b, ar) =>
      `Det saknas ${b} för att kunna sluta sätta in pengar och ändå sluta arbeta ${String(ar)}`,
    antagande: "med mellanantagandet",
  },
  forsiktigt: {
    namn: "Försiktigt mål",
    text: "Summan som gör att planen håller också med det försiktiga antagandet om avkastning.",
    kvar: (b) => `${b} kvar till det försiktiga målet`,
    antagande: "med försiktig avkastning",
  },
  sluta_i_dag: {
    namn: "Sluta arbeta i dag",
    text: "Summan som gör att pengarna räcker hela planen om lönen upphör redan nu.",
    kvar: (b) => `Det saknas ${b} för att kunna sluta arbeta i dag`,
    antagande: "med mellanantagandet",
  },
};

export const STRESSNAMN: Record<Stresstest["id"], string> = {
  plan: "Planen som den är",
  borsfall: `Börsen faller ${STRESS.borsfall} % det år lönen upphör`,
  lagre_pension: `Alla pensioner blir ${STRESS.pension} % lägre`,
  hogre_utgifter: `Utgifterna blir ${STRESS.utgifter} % högre`,
  langre_liv: `Pengarna ska räcka till ${String(STRESS.alder)} års ålder`,
};

/** Nearer goals, what the plan can take, and how much could be spent. Worked out after drawing. */
function Fordjupning(props: {
  plan: PlanData;
  senaste: Avstamning | null;
  del: Del;
  /** Index of the return assumption that the Risk section is shown with. */
  riskVal: number;
}) {
  const regelAr = DEFAULT_YEAR;
  const [mil, setMil] = useState<readonly Milstolpe[] | null>(null);
  const [stress, setStress] = useState<readonly Stresstest[] | null>(null);
  const [maxUtgifter, setMaxUtgifter] = useState<number | null | undefined>(undefined);
  const hushall = useMemo(
    () => hushallMedAvstamning(props.plan, regelAr, props.senaste),
    [props.plan, regelAr, props.senaste],
  );
  const forsiktig = useMemo(() => {
    const t = tolka(props.plan, regelAr);
    return t.ok && hushall ? { ...hushall, realAvkastning: t.plan.avkastning[0] } : null;
  }, [props.plan, regelAr, hushall]);
  const riskHushall = useMemo(() => {
    const t = tolka(props.plan, regelAr);
    const realAvkastning = t.ok ? t.plan.avkastning[props.riskVal] : undefined;
    return hushall && realAvkastning ? { ...hushall, realAvkastning } : null;
  }, [props.plan, regelAr, hushall, props.riskVal]);
  // The risk figures are worked out again for each assumption; a slower answer for an earlier
  // choice is dropped, so the page always settles on the last one.
  const riskSedd = useSett(props.del === "risk");
  const milSedd = useSett(props.del === "oversikt" || props.del === "mal");
  useEffect(() => {
    if (riskHushall === null || !riskSedd) return;
    let aktuell = true;
    const timers = [
      window.setTimeout(() => {
        if (aktuell) setStress(stresstester(riskHushall));
      }, 900),
      window.setTimeout(() => {
        if (aktuell) setMaxUtgifter(hogstaUtgifter(riskHushall));
      }, 1050),
    ];
    return () => {
      aktuell = false;
      timers.forEach((timer) => {
        window.clearTimeout(timer);
      });
      setStress(null);
      setMaxUtgifter(undefined);
    };
  }, [riskHushall, riskSedd]);
  useEffect(() => {
    if (hushall === null || forsiktig === null || !milSedd) return;
    let aktuell = true;
    const timer = window.setTimeout(() => {
      if (aktuell) setMil(milstolpar(hushall, forsiktig));
    }, 900);
    return () => {
      aktuell = false;
      window.clearTimeout(timer);
      setMil(null);
    };
  }, [hushall, forsiktig, milSedd]);

  if (hushall === null) return null;
  const nuUtgifter = Math.round(hushall.utgifterPerAr / 1200);
  const riskNamn = `${RETURN_ASSUMPTIONS[props.riskVal]?.label ?? ""} avkastning`;
  const nasta = mil?.find((m) => !m.nadd && m.saknas !== null) ?? null;
  const nu = kapital(hushall);
  const slutAr = Math.max(
    hushall.startAr,
    ...hushall.personer.filter((p) => p.lonPerAr > 0).map((p) => p.fodelsear + p.slutaJobbaAlder),
  );
  const procent = (m: Milstolpe) =>
    m.promille === null ? "" : `${(m.promille / 10).toLocaleString("sv-SE")} %`;
  const plan0 = stress?.find((t) => t.id === "plan") ?? null;
  const flyttat = (t: Stresstest): string => {
    if (t.tidigasteAr === null) return "Inget år håller";
    if (t.id === "plan" || plan0?.tidigasteAr == null) return String(t.tidigasteAr);
    const d = t.tidigasteAr - plan0.tidigasteAr;
    return d === 0
      ? `${String(t.tidigasteAr)}, samma år`
      : `${String(t.tidigasteAr)}, ${String(d)} år senare`;
  };
  return (
    <>
      <div hidden={props.del !== "oversikt"}>
        {nasta ? (
          <div className="panel next-milestone" style={{ marginTop: "1.5rem" }}>
            <p className="eyebrow">Nästa milstolpe</p>
            <h2>{MILSTOLPE[nasta.id].kvar(kr(nasta.saknas ?? 0), slutAr)}</h2>
            <span className="meter" role="img" aria-label={`${procent(nasta)} av summan.`}>
              <span style={{ width: `${String((nasta.promille ?? 0) / 10)}%` }} />
            </span>
            <p className="hint">
              Du har {kr(nu)} av {kr(nasta.mal ?? 0)}. Det är {procent(nasta)} av målet
              {MILSTOLPE[nasta.id].antagande ? ` ${MILSTOLPE[nasta.id].antagande ?? ""}` : ""}.{" "}
              {MILSTOLPE[nasta.id].text}
            </p>
          </div>
        ) : null}
      </div>
      <div hidden={props.del !== "mal"}>
        <div className="panel" style={{ marginTop: "1.5rem" }}>
          <h2>Milstolpar på vägen</h2>
          {mil === null ? (
            <p className="empty">Räknar.</p>
          ) : (
            <ol className="milestones track">
              {mil.map((m) => (
                <li
                  key={m.id}
                  className={m.nadd ? "done" : m.id === nasta?.id ? "next" : undefined}
                >
                  <strong>
                    {MILSTOLPE[m.id].namn}
                    <span>
                      {m.nadd
                        ? "Nådd"
                        : m.saknas === null
                          ? "Nås inte med kapital ensamt"
                          : `${kr(m.saknas)} kvar`}
                    </span>
                  </strong>
                  {m.promille !== null ? (
                    <span
                      className="meter"
                      role="img"
                      aria-label={`${procent(m)} av ${kr(m.mal ?? 0)}.`}
                    >
                      <span style={{ width: `${String(m.promille / 10)}%` }} />
                    </span>
                  ) : null}
                  <small>
                    {m.promille !== null && !m.nadd
                      ? `${procent(m)} av ${kr(m.mal ?? 0)}${MILSTOLPE[m.id].antagande ? ` ${MILSTOLPE[m.id].antagande ?? ""}` : ""}. `
                      : m.nadd && m.mal !== null && m.mal > 0
                        ? `Nådd: ${kr(m.mal)}${MILSTOLPE[m.id].antagande ? ` ${MILSTOLPE[m.id].antagande ?? ""}` : ""}. `
                        : ""}
                    {MILSTOLPE[m.id].text}
                  </small>
                </li>
              ))}
            </ol>
          )}
          <p className="hint">
            Varje milstolpe är en summa som kontona skulle behöva innehålla i dag, uträknad för din
            plan med mellanantagandet om inget annat står. Andelen avrundas nedåt, så att en
            milstolpe aldrig visas som nådd innan den är det.
          </p>
        </div>
      </div>
      <div hidden={props.del !== "risk"}>
        <div className="panel" style={{ marginTop: "1.5rem" }}>
          <h2>Vad tål planen?</h2>
          <p className="scope">{riskNamn}</p>
          {stress === null ? (
            <p className="empty">Räknar.</p>
          ) : (
            <div className="table-scroll">
              <table className="compare">
                <thead>
                  <tr>
                    <th scope="col">Om det här händer</th>
                    <th scope="col">Utfall</th>
                    <th scope="col">Kvar på kontona planens sista år</th>
                    <th scope="col">Mer som skulle behövas i dag</th>
                    <th scope="col">Tidigaste år att sluta</th>
                  </tr>
                </thead>
                <tbody>
                  {stress.map((t) => (
                    <tr key={t.id}>
                      <th scope="row">{STRESSNAMN[t.id]}</th>
                      <td className={t.haller ? "ok" : "bad"}>
                        {t.haller
                          ? `Räcker hela vägen, till ${String(t.tillAr)}`
                          : `Sista helt finansierade år ${String(t.sistaAr)}. Underskott från ${String(t.sistaAr + 1)}`}
                      </td>
                      <td>{t.haller ? kr(t.kvarVidSlut) : "0 kr"}</td>
                      <td>
                        {t.haller
                          ? "Inget"
                          : t.saknasIdag === null
                            ? "Inget kapital i dag räcker"
                            : kr(t.saknasIdag)}
                      </td>
                      <td>{flyttat(t)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="hint">
            En sak ändras i taget, med det antagande om avkastning som är valt överst. Det är tänkta
            händelser, inte prognoser, och de har inga sannolikheter. Det som finns kvar gäller
            planens sista år, det som skulle behövas gäller kontona i dag: de två beloppen avser
            olika tidpunkter. Tidigaste år är det första år då planen håller med händelsen inräknad.
          </p>
        </div>
        <div className="panel" style={{ marginTop: "1.5rem" }}>
          <h2>Hur mycket går att spendera?</h2>
          <p className="scope">{riskNamn}</p>
          <p>
            {maxUtgifter === undefined
              ? "Räknar."
              : maxUtgifter === null
                ? "Planen håller inte ens utan de löpande utgifterna efter arbetslivet."
                : `Planen håller med utgifter upp till ${maxUtgifter.toLocaleString("sv-SE")} kr per månad efter att lönen upphört. I planen står ${nuUtgifter.toLocaleString("sv-SE")} kr.`}
          </p>
          <p className="hint">
            Med det valda antagandet och åldrarna i planen. Inte ett råd om vad du bör spendera.
            {(hushall.utgiftsandringar?.length ?? 0) > 0 ? ` ${UTGIFTSANDRING_NOT}` : ""}
          </p>
        </div>
      </div>
    </>
  );
}

/**
 * True from the first time `visas` is true. The sections of the tracking page each take
 * hundreds of projections; a section is worked out when it is first opened, not on load.
 */
function useSett(visas: boolean): boolean {
  const [sett, setSett] = useState(visas);
  if (visas && !sett) setSett(true);
  return sett || visas;
}

/** The stop year against the spending: where the plan holds, one projection per cell. */
function Karta(props: { plan: PlanData; senaste: Avstamning | null; visas: boolean; val: number }) {
  const regelAr = DEFAULT_YEAR;
  const { val } = props;
  const [ruta, setRuta] = useState<{ r: number; c: number } | null>(null);
  const [karta, setKarta] = useState<Hallbarhetskarta | null>(null);
  const hushall = useMemo(() => {
    const bas = hushallMedAvstamning(props.plan, regelAr, props.senaste);
    const t = tolka(props.plan, regelAr);
    const realAvkastning = t.ok ? t.plan.avkastning[val] : undefined;
    return bas && realAvkastning ? { ...bas, realAvkastning } : null;
  }, [props.plan, regelAr, props.senaste, val]);
  useEffect(() => {
    if (hushall === null || !props.visas) return;
    let aktuell = true;
    const timer = window.setTimeout(() => {
      const resultat = hallbarhetskarta(hushall);
      if (aktuell) setKarta(resultat);
    }, 80);
    return () => {
      aktuell = false;
      window.clearTimeout(timer);
    };
  }, [hushall, props.visas]);

  if (hushall === null) return null;
  const en = hushall.personer.length === 1 ? hushall.personer[0] : undefined;
  const rubrik = (ar: number) => (en ? String(ar - en.fodelsear) : String(ar));
  /** The chosen cell in words; the plan's own cell until one is chosen. */
  const lasUt = (k: Hallbarhetskarta): string => {
    const r = ruta?.r ?? k.utgifter.indexOf(k.planens.utgifter);
    const c = ruta?.c ?? k.ar.indexOf(k.planens.ar);
    const [ar, kronor] = [k.ar[c], k.utgifter[r]];
    if (ar === undefined || kronor === undefined) return "Välj en ruta för att läsa ut den.";
    const slut = k.underskott[r]?.[c] ?? null;
    const vem = en
      ? `Sluta vid ${String(ar - en.fodelsear)} år, ${String(ar)}`
      : `Sluta ${String(ar)}`;
    const utfall =
      slut === null
        ? `pengarna räcker hela planen, till ${String(hushall.tillAr)}`
        : `sista helt finansierade år är ${String(slut - 1)}, underskott från ${String(slut)}`;
    return `${vem}, med ${kronor.toLocaleString("sv-SE")} kr per månad${ruta === null ? " (planen som den står)" : ""}: ${utfall}. ${RETURN_ASSUMPTIONS[val]?.label ?? ""} avkastning.`;
  };
  return (
    <div className="panel" style={{ marginTop: "1.5rem" }}>
      <h2>Slutår mot utgifter: var håller planen?</h2>
      <p className="scope">{RETURN_ASSUMPTIONS[val]?.label ?? ""} avkastning</p>
      {karta === null ? (
        <p className="empty">Räknar.</p>
      ) : (
        <div className="table-scroll">
          <table className="heat">
            <caption>
              {en ? "Ålder då lönen upphör" : "År då alla slutar arbeta"}, mot utgifter per månad
              därefter
            </caption>
            <thead>
              <tr>
                <th scope="col">Utgifter</th>
                {karta.ar.map((ar) => (
                  <th scope="col" key={ar}>
                    {rubrik(ar)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {karta.utgifter.map((kronor, r) => (
                <tr key={kronor}>
                  <th scope="row">{kronor.toLocaleString("sv-SE")} kr</th>
                  {karta.ar.map((ar, c) => {
                    const slut = karta.underskott[r]?.[c] ?? null;
                    const egen = kronor === karta.planens.utgifter && ar === karta.planens.ar;
                    return (
                      <td
                        key={ar}
                        className={`${slut === null ? "ok" : "bad"}${egen ? " own" : ""}${ruta?.r === r && ruta.c === c ? " picked" : ""}`}
                      >
                        <button
                          type="button"
                          aria-pressed={ruta?.r === r && ruta.c === c}
                          onClick={() => {
                            setRuta({ r, c });
                          }}
                        >
                          <span aria-hidden="true">{slut === null ? "✓" : "×"}</span>
                          <span className="visually-hidden">
                            {rubrik(ar)}, {kronor.toLocaleString("sv-SE")} kr:{" "}
                            {slut === null ? "håller" : `tar slut ${String(slut)}`}
                            {egen ? ", planen" : ""}
                          </span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {karta !== null ? (
        <p className="answer" aria-live="polite">
          {lasUt(karta)}
        </p>
      ) : null}
      <p className="hint">
        {(hushall.utgiftsandringar?.length ?? 0) > 0 ? `${UTGIFTSANDRING_NOT} ` : ""}
        Välj en ruta för att läsa ut den. Varje ruta är planen räknad en gång till med det slutåret
        och de utgifterna, allt annat lika. Bocken betyder att pengarna räcker hela planen, krysset
        att de tar slut. Rutan med ram är planen som den står. Rutnätet visar vad uträkningen ger,
        inte vad som är troligt.
      </p>
    </div>
  );
}

/**
 * The margin in today's saving: how much less could be saved with the plan still holding to
 * the year in it, or how much more it would take, for each of the three return assumptions.
 */
function Utrymme(props: { plan: PlanData; senaste: Avstamning | null; visas: boolean }) {
  const regelAr = DEFAULT_YEAR;
  const [svar, setSvar] = useState<readonly (number | null)[] | null>(null);
  const hushall = useMemo(
    () => hushallMedAvstamning(props.plan, regelAr, props.senaste),
    [props.plan, regelAr, props.senaste],
  );
  const avkastning = useMemo(() => {
    const t = tolka(props.plan, regelAr);
    return t.ok ? t.plan.avkastning : null;
  }, [props.plan, regelAr]);
  const slutAr =
    hushall === null
      ? null
      : Math.max(
          hushall.startAr,
          ...hushall.personer
            .filter((p) => p.lonPerAr > 0)
            .map((p) => p.fodelsear + p.slutaJobbaAlder),
        );
  const sedd = useSett(props.visas);
  useEffect(() => {
    if (hushall === null || avkastning === null || slutAr === null || !sedd) return;
    let aktuell = true;
    const timer = window.setTimeout(() => {
      // Kronor per month: positive is room, negative is what is missing, null is "more
      // saving alone is not enough".
      const resultat = avkastning.map((realAvkastning) => {
        const h = { ...hushall, realAvkastning };
        const s = sparutrymme(h);
        if (s.krav !== null) return s.nu - s.krav;
        const krav = sparkravForAr(h, slutAr);
        return krav.utfall === "spara_mer" ? -krav.krPerManad : null;
      });
      if (aktuell) setSvar(resultat);
    }, 1300);
    return () => {
      aktuell = false;
      window.clearTimeout(timer);
    };
  }, [hushall, avkastning, slutAr, sedd]);
  if (hushall === null || slutAr === null) return null;
  const tal = (v: number) => `${Math.abs(v).toLocaleString("sv-SE")} kr`;
  const mellan = svar?.[1] ?? null;
  return (
    <div className="panel" style={{ marginTop: "1.5rem" }}>
      <h2>Din frihetsmarginal</h2>
      {svar === null ? (
        <p className="empty">Räknar.</p>
      ) : (
        <>
          <p className="margin-figure">
            {mellan === null ? "Ingen" : `${mellan < 0 ? "−" : ""}${tal(mellan)} per månad`}
          </p>
          <p>
            {mellan === null
              ? `Med mellanantagandet räcker inte mer sparande ensamt för att sluta arbeta ${String(slutAr)}.`
              : mellan >= 0
                ? `Så mycket kan månadssparandet minska utan att planen slutar hålla för ${String(slutAr)}, med mellanantagandet. Med försiktig avkastning är marginalen en annan: se nedan.`
                : `Så mycket mer behöver sparas per månad för att planen ska hålla för ${String(slutAr)}, med mellanantagandet.`}
            {harSparstopp(props.plan) ? ` ${SPARSTOPP_NOT}` : ""}
          </p>
          <ul className="margin-bars">
            {svar.map((v, i) => {
              const storst = Math.max(1, ...svar.map((x) => Math.abs(x ?? 0)));
              const bredd = v === null ? 0 : (Math.abs(v) / storst) * 50;
              return (
                <li key={RETURN_ASSUMPTIONS[i]?.label} className={i === 1 ? "mid" : undefined}>
                  <span className="margin-name">{RETURN_ASSUMPTIONS[i]?.label}</span>
                  <span className="margin-track" aria-hidden="true">
                    {v === null ? null : (
                      <span
                        className={v < 0 ? "minus" : "plus"}
                        style={
                          v < 0
                            ? { right: "50%", width: `${String(bredd)}%` }
                            : { left: "50%", width: `${String(bredd)}%` }
                        }
                      />
                    )}
                  </span>
                  <span className={v !== null && v < 0 ? "margin-value minus" : "margin-value"}>
                    {v === null
                      ? "Går inte med mer sparande ensamt"
                      : v >= 0
                        ? `+${tal(v)} per månad`
                        : `−${tal(v)} per månad`}
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <p className="hint">
        Marginalen är skillnaden mellan det månadssparande som står i planen och det lägsta, i hela
        hundratal, som gör att pengarna räcker hela planen om du arbetar till {slutAr} och allt
        annat är lika. Ett minus betyder att det saknas. De tre antagandena har inga sannolikheter,
        och marginalen är ingen garanti: den säger vad uträkningen tål, inte vad du bör göra med
        pengarna.
      </p>
    </div>
  );
}

/** What a one-off cost does to the earliest year to stop. */
function Kop(props: { plan: PlanData; senaste: Avstamning | null; visas: boolean }) {
  const regelAr = DEFAULT_YEAR;
  const [belopp, setBelopp] = useState("250 000");
  const [ar, setAr] = useState(regelAr + 1);
  const [svar, setSvar] = useState<ReturnType<typeof kopetsKostnad> | null>(null);
  const hushall = useMemo(
    () => hushallMedAvstamning(props.plan, regelAr, props.senaste),
    [props.plan, regelAr, props.senaste],
  );
  const kronor = Number(belopp.replace(/\s/g, ""));
  const giltigt = /^\d{1,9}$/.test(belopp.replace(/\s/g, "")) && kronor > 0;
  const sedd = useSett(props.visas);
  useEffect(() => {
    if (hushall === null || !giltigt || !sedd) return;
    let aktuell = true;
    const timer = window.setTimeout(() => {
      const resultat = kopetsKostnad(hushall, kronor, ar);
      if (aktuell) setSvar(resultat);
    }, 350);
    return () => {
      aktuell = false;
      window.clearTimeout(timer);
      setSvar(null);
    };
  }, [hushall, kronor, ar, giltigt, sedd]);

  if (hushall === null) return null;
  const artal = Array.from({ length: 30 }, (_, i) => regelAr + i).filter(
    (y) => y <= hushall.tillAr,
  );
  const text = (): string => {
    if (!giltigt) return "Skriv ett belopp i hela kronor.";
    if (svar === null) return "Räknar.";
    if (svar.utan === null) return "Inget år håller i planen som den är, med eller utan köpet.";
    if (svar.med === null) return `Utan köpet: ${String(svar.utan)}. Med köpet håller inget år.`;
    const d = svar.med - svar.utan;
    return d === 0
      ? `Tidigaste år att sluta arbeta är ${String(svar.utan)} både med och utan köpet. Skillnaden är mindre än ett år.`
      : `Köpet flyttar tidigaste år att sluta arbeta från ${String(svar.utan)} till ${String(svar.med)}: ${String(d)} år senare.`;
  };
  return (
    <div className="panel" style={{ marginTop: "1.5rem" }}>
      <h2>Vad kostar ett köp i tid?</h2>
      <div className="form-row">
        <KronorField id="kop-belopp" label="Belopp" value={belopp} onChange={setBelopp} />
        <div className="field">
          <label htmlFor="kop-ar">År</label>
          <select
            id="kop-ar"
            value={ar}
            onChange={(event) => {
              setAr(Number(event.target.value));
            }}
          >
            {artal.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p className="answer" aria-live="polite">
        {text()}
      </p>
      <p className="hint">
        Beloppet tas ur sparandet det året, utöver utgifterna i planen, med mellanantagandet.
        Uträkningen görs i hela år. Det visar vad som händer i planen, inte om köpet är rätt för
        dig.
      </p>
    </div>
  );
}

/**
 * What it takes to stop in a year the user picks: the extra monthly saving, for each of the
 * three return assumptions.
 */
function Malar(props: {
  plan: PlanData;
  senaste: Avstamning | null;
  planAr: number | null;
  del: Del;
}) {
  const regelAr = DEFAULT_YEAR;
  const [val, setVal] = useState<number | null>(null);
  const [krav, setKrav] = useState<readonly Sparkrav[] | null>(null);
  const [utrymme, setUtrymme] = useState<Loneutrymme | null>(null);
  // The earlier answer stays in place, dimmed, while the new one is worked out.
  const [raknar, setRaknar] = useState(false);
  const bas = useMemo(
    () => hushallMedAvstamning(props.plan, regelAr, props.senaste),
    [props.plan, regelAr, props.senaste],
  );
  const avkastning = useMemo(() => {
    const t = tolka(props.plan, regelAr);
    return t.ok ? t.plan.avkastning : null;
  }, [props.plan, regelAr]);
  const malAr = val ?? (props.planAr === null ? null : Math.max(regelAr, props.planAr - 2));
  const sedd = useSett(props.del === "mal");
  useEffect(() => {
    if (bas === null || avkastning === null || malAr === null || !sedd) return;
    let aktuell = true;
    const timer = window.setTimeout(() => {
      // At most the whole wage after tax can be saved: the search stops there.
      const tak = loneutrymme(bas, malAr);
      const result = avkastning.map((realAvkastning) =>
        sparkravForAr({ ...bas, realAvkastning }, malAr),
      );
      setUtrymme(tak);
      if (!aktuell) return;
      setKrav(result);
      setRaknar(false);
    }, 400);
    setRaknar(true);
    return () => {
      aktuell = false;
      window.clearTimeout(timer);
    };
  }, [bas, avkastning, malAr, sedd]);

  if (bas === null || malAr === null) return null;
  const ar = Array.from({ length: 25 }, (_, i) => regelAr + i).filter((y) => y <= bas.tillAr);
  const text = (k: Sparkrav): string =>
    k.utfall === "haller_redan"
      ? "Håller redan, utan att spara mer"
      : k.utfall === "spara_mer"
        ? `Spara ${k.krPerManad.toLocaleString("sv-SE")} kr mer per månad`
        : "Går inte att nå med mer sparande, fördelat som i planen";
  // What the requirement means next to the wage it would have to come out of.
  const andel = (k: Sparkrav): string | null =>
    k.utfall !== "spara_mer" || utrymme === null || utrymme.lonEfterSkatt === 0
      ? null
      : `${(utrymme.sparande + k.krPerManad).toLocaleString("sv-SE")} kr i månaden totalt, ${String(Math.round(((utrymme.sparande + k.krPerManad) * 100) / utrymme.lonEfterSkatt))} % av hushållets löner efter skatt`;
  return (
    <div className="panel" style={{ marginTop: "1.5rem" }} hidden={props.del !== "mal"}>
      <h2>Vad krävs för att kunna sluta ett visst år?</h2>
      <div className="field" style={{ maxWidth: "16rem", marginBottom: "1rem" }}>
        <label htmlFor="mal-ar">Jag vill kunna sluta arbeta</label>
        <select
          id="mal-ar"
          value={malAr}
          onChange={(event) => {
            setVal(Number(event.target.value));
          }}
        >
          {ar.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>
      {krav === null ? (
        <p className="empty">Räknar.</p>
      ) : (
        <dl className={raknar ? "rows stale" : "rows"} aria-busy={raknar}>
          {krav.map((k, i) => (
            <div className="row" key={RETURN_ASSUMPTIONS[i]?.label}>
              <dt>{RETURN_ASSUMPTIONS[i]?.label} avkastning</dt>
              <dd>
                {text(k)}
                {andel(k) ? <small>{andel(k)}</small> : null}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {utrymme !== null && krav?.some((k) => k.utfall === "gar_inte") ? (
        <p className="assumption">
          {utrymme.lonEfterSkatt === 0
            ? "Fram till det året finns inget år då alla i hushållet arbetar, och sparandet räknas bara sådana år."
            : `Med sparandet fördelat som i planen går det att spara högst ${(utrymme.sparande + utrymme.hogstaExtra).toLocaleString("sv-SE")} kr i månaden innan någon sparar mer än sin egen lön efter skatt. Hushållets löner efter skatt är ${utrymme.lonEfterSkatt.toLocaleString("sv-SE")} kr i månaden om alla arbetar till dess. Sparandet räknas de år då alla i hushållet arbetar.`}{" "}
          Där det inte räcker krävs att något annat i planen är annorlunda för att året ska hålla:
          ett senare slutår, lägre utgifter efter arbetslivet, högre inkomst eller mer kapital.
        </p>
      ) : null}
      <p className="hint">
        Utöver sparandet i planen, från och med nu, om alla i hushållet slutar arbeta det året och
        allt annat är som i planen. Svaret är prövat i samma uträkning som resten. Det visar vad som
        krävs i uträkningen, inte vad du bör göra.
        {bas.personer.some((p) => p.sparaTillAlder !== undefined) ? ` ${SPARSTOPP_NOT}` : ""}
      </p>
    </div>
  );
}

/**
 * How far along the user is, and what moves the year. Both take a few hundred projections, so
 * they are worked out a piece at a time after the page has been drawn.
 */
export function Malbildspanel(props: { plan: PlanData; senaste: Avstamning | null; del: Del }) {
  const regelAr = DEFAULT_YEAR;
  const hushall = useMemo(
    () => hushallMedAvstamning(props.plan, regelAr, props.senaste),
    [props.plan, regelAr, props.senaste],
  );
  const [riskVal, setRiskVal] = useState(1);
  const [mal, setMal] = useState<Malbild | null>(null);
  const [spakar, setSpakar] = useState<readonly Spak[]>([]);
  const sedd = useSett(props.del === "mal" || props.del === "scenarier");
  useEffect(() => {
    if (hushall === null || !sedd) return;
    let aktuell = true;
    const timers: number[] = [];
    const senare = (fn: () => void, ms: number) => {
      timers.push(
        window.setTimeout(() => {
          if (aktuell) fn();
        }, ms),
      );
    };
    senare(() => {
      setMal(malbild(hushall));
    }, 30);
    const klara: Spak[] = [];
    varianter(hushall).forEach((variant, i) => {
      senare(
        () => {
          klara.push(spak(variant));
          setSpakar([...klara]);
        },
        120 + i * 60,
      );
    });
    return () => {
      aktuell = false;
      timers.forEach((timer) => {
        window.clearTimeout(timer);
      });
      setMal(null);
      setSpakar([]);
    };
  }, [hushall, sedd]);

  if (hushall === null) return null;
  // Never shown as complete before it is: 99,6 % stays 99,6 %.
  const coast =
    mal?.behovUtanSparande == null || mal.behovUtanSparande === 0
      ? null
      : mal.nu / mal.behovUtanSparande;
  const coastText =
    coast === null
      ? ""
      : coast >= 1
        ? "100 %"
        : `${(Math.floor(coast * 1000) / 10).toLocaleString("sv-SE")} %`;
  const planAr = spakar.find((s) => s.sort === "plan")?.tidigasteAr ?? null;
  const skillnad = (s: Spak): string => {
    if (s.tidigasteAr === null) return "inget år";
    if (planAr === null) return String(s.tidigasteAr);
    const d = s.tidigasteAr - planAr;
    return d === 0
      ? `${String(s.tidigasteAr)}, samma år`
      : `${String(s.tidigasteAr)}, ${String(Math.abs(d))} år ${d < 0 ? "tidigare" : "senare"}`;
  };
  // Sorted by effect, earliest year first, on one scale of years with the plan's year marked.
  const sorterade = [...spakar].sort(
    (a, b) => (a.tidigasteAr ?? Infinity) - (b.tidigasteAr ?? Infinity),
  );
  const kandaAr = spakar.map((s) => s.tidigasteAr).filter((y): y is number => y !== null);
  const [forstaAr, sistaAr] = [Math.min(...kandaAr) - 1, Math.max(...kandaAr) + 1];
  const lage = (ar: number | null): string =>
    ar === null || sistaAr === forstaAr
      ? "50%"
      : `${String(((ar - forstaAr) / (sistaAr - forstaAr)) * 100)}%`;
  const rubrik = (s: Spak): string =>
    s.sort === "sparande"
      ? `Sparar ${s.belopp.toLocaleString("sv-SE")} kr mer per månad`
      : `Utgifter ${Math.abs(s.belopp).toLocaleString("sv-SE")} kr ${s.belopp < 0 ? "lägre" : "högre"} per månad`;

  return (
    <>
      <Malar plan={props.plan} senaste={props.senaste} planAr={planAr} del={props.del} />
      <div hidden={props.del !== "mal"}>
        <div className="panel" style={{ marginTop: "1.5rem" }}>
          <h2>Var står du i dag?</h2>
          {mal === null ? (
            <p className="empty">Räknar.</p>
          ) : (
            <dl className="qa">
              <div>
                <dt>Räcker sparandet om du fortsätter enligt planen?</dt>
                <dd>
                  {mal.behov === null
                    ? "Nej. Planen håller inte, hur mycket som än finns på kontona i dag: pensionerna räcker inte till utgifterna."
                    : mal.nu >= mal.behov
                      ? `Ja, med mellanantagandet och arbete till ${String(mal.slutAr)}. Det behövs ${kr(mal.behov)} i dag och du har ${kr(mal.nu)}.`
                      : `Inte än. Det saknas ${kr(mal.behov - mal.nu)} i dag, med mellanantagandet och arbete till ${String(mal.slutAr)}.`}
                </dd>
              </div>
              <div>
                <dt>Kan du sluta sätta in pengar redan i dag?</dt>
                <dd>
                  {mal.behovUtanSparande === null
                    ? "Nej, inte med de här pensionerna och utgifterna."
                    : mal.nu >= mal.behovUtanSparande
                      ? `Ja, om du arbetar till ${String(mal.slutAr)} och täcker dina utgifter med lön till dess. Det kräver ${kr(mal.behovUtanSparande)} i dag.`
                      : `Det saknas ${kr(mal.behovUtanSparande - mal.nu)}, om du arbetar till ${String(mal.slutAr)} och täcker dina utgifter med lön till dess.`}
                  {coast !== null ? (
                    <>
                      <span
                        className="meter"
                        role="img"
                        aria-label={`${coastText} av det som krävs utan fler insättningar.`}
                      >
                        <span style={{ width: `${String(Math.min(100, coast * 100))}%` }} />
                      </span>
                      <small>
                        {coastText} av {kr(mal.behovUtanSparande ?? 0)}. Det här kallas ibland Coast
                        FIRE. Det betyder inte att du kan sluta arbeta i dag.
                      </small>
                    </>
                  ) : null}
                </dd>
              </div>
              <div>
                <dt>När kan du tidigast sluta arbeta med fortsatt sparande?</dt>
                <dd>
                  {spakar.length === 0
                    ? "Räknar."
                    : planAr === null
                      ? "Inget år håller med mellanantagandet."
                      : planAr === mal.slutAr
                        ? `${String(planAr)}, med mellanantagandet. Det är samma år som i planen, och då har du ${kr(mal.vidSlut)} på kontona.`
                        : `${String(planAr)}, med mellanantagandet. I planen står ${String(mal.slutAr)}: arbetar du till dess har du ${kr(mal.vidSlut)} på kontona när lönen upphör.`}
                </dd>
              </div>
            </dl>
          )}
          <p className="hint">
            Allt är uträknat för just din plan, med åldrarna för att sluta arbeta som står i den.
          </p>
        </div>
      </div>
      <div hidden={props.del !== "scenarier"}>
        <div className="panel" style={{ marginTop: "1.5rem" }}>
          <h2>Vad flyttar året?</h2>
          <p className="hint" style={{ marginBottom: "0.75rem" }}>
            Tidigaste år att sluta arbeta om en sak i planen ändras och allt annat är som i dag.
          </p>
          <ol className="levers">
            {sorterade.map((s) => {
              const ar = s.tidigasteAr;
              const d = ar === null || planAr === null ? 0 : ar - planAr;
              return (
                <li key={s.id} className={s.sort === "plan" ? "base" : undefined}>
                  <span className="lever-name">
                    {s.sort === "plan" ? "Planen som den är" : rubrik(s)}
                  </span>
                  <span className="lever-track" aria-hidden="true">
                    <span className="lever-base" style={{ left: lage(planAr) }} />
                    {ar !== null && planAr !== null && d !== 0 ? (
                      <span
                        className={d < 0 ? "lever-bar early" : "lever-bar late"}
                        style={{
                          left: lage(Math.min(ar, planAr)),
                          width: `calc(${lage(Math.max(ar, planAr))} - ${lage(Math.min(ar, planAr))})`,
                        }}
                      />
                    ) : null}
                    {ar !== null ? <span className="lever-dot" style={{ left: lage(ar) }} /> : null}
                  </span>
                  <span className="lever-value">
                    {s.sort === "plan" ? (ar ?? "inget år") : skillnad(s)}
                  </span>
                </li>
              );
            })}
          </ol>
          {spakar.length < 5 ? <p className="empty">Räknar.</p> : null}
          <p className="hint">
            Det här visar vad som händer i uträkningen. Det är inte ett råd om vad du ska göra.
            {harSparstopp(props.plan) ? ` ${SPARSTOPP_NOT}` : ""}
          </p>
        </div>
      </div>
      <div hidden={props.del !== "scenarier"}>
        <Kop plan={props.plan} senaste={props.senaste} visas={props.del === "scenarier"} />
      </div>
      <div hidden={props.del !== "mal"}>
        <Utrymme plan={props.plan} senaste={props.senaste} visas={props.del === "mal"} />
      </div>
      <div hidden={props.del !== "risk"}>
        <div className="scope-bar">
          <div className="field">
            <label htmlFor="risk-val">Avkastning i hela riskdelen</label>
            <select
              id="risk-val"
              value={riskVal}
              onChange={(event) => {
                setRiskVal(Number(event.target.value));
              }}
            >
              {RETURN_ASSUMPTIONS.map((a, i) => (
                <option key={a.label} value={i}>
                  {a.label}
                </option>
              ))}
            </select>
          </div>
          <p className="hint">
            Valet styr rutnätet, vad planen tål och hur mycket som går att spendera. Det gäller bara
            den här vyn: planen ändras inte, och resten av uppföljningen räknar med
            mellanantagandet.
          </p>
        </div>
        <Karta
          plan={props.plan}
          senaste={props.senaste}
          visas={props.del === "risk"}
          val={riskVal}
        />
      </div>
      <Fordjupning plan={props.plan} senaste={props.senaste} del={props.del} riskVal={riskVal} />
    </>
  );
}
