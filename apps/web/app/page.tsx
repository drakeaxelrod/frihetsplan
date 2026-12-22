import Link from "next/link";
import {
  BridgeIcon,
  CalendarIcon,
  CheckIcon,
  LockIcon,
  PiggyIcon,
  RangeIcon,
  ReceiptIcon,
  ScaleIcon,
  SourceIcon,
  SwapIcon,
} from "@/components/icons";
import { Reveal } from "@/components/Reveal";
import { LevandeExempel } from "@/components/LevandeExempel";
import { ProgressChart } from "@/components/ProgressChart";
import { exempel, exempelIsk, exempelUppfoljning } from "@/lib/exempel";
import { formatKr, formatWholeKr } from "@/lib/format";

const tecken = (n: number) =>
  `${n >= 0 ? "+" : "−"}${Math.abs(Math.round(n)).toLocaleString("sv-SE")} kr`;

export default function Home() {
  const ex = exempel();
  const isk = exempelIsk();
  const up = exempelUppfoljning();
  const tidigare = up.tidigare[1];
  return (
    <>
      <section className="hero">
        <div className="hero-top">
          <h1>
            När kan du <em>sluta jobba?</em>
          </h1>
          <div>
            <p className="lead">
              Din lön, ditt sparande och din pension. Se när du kan sluta arbeta, med svenska
              skatteregler inräknade.
            </p>
            <div className="hero-actions">
              <Link href="/plan/" className="button large">
                Bygg din plan
              </Link>
              <Link href="#exempel" className="button secondary large">
                Se ett exempel
              </Link>
            </div>
            <p className="trust">
              <span>
                <CheckIcon />
                Gratis utan konto
              </span>
              <span>
                <LockIcon />
                Beräknas i webbläsaren
              </span>
              <span>
                <ScaleIcon />
                Inga provisioner
              </span>
            </p>
          </div>
        </div>

        <LevandeExempel start={ex} />
      </section>

      <Reveal className="section">
        <div className="section-head">
          <h2 id="h-lita">Byggt för att du ska kunna kontrollera allt</h2>
          <p>
            En kalkyl om din pension är bara värd något om du kan se hur den är gjord. Därför visar
            vi uträkningen, inte bara svaret.
          </p>
        </div>
        <ul className="features">
          <li>
            <span className="icon">
              <SourceIcon />
            </span>
            <h3>Varje siffra har en källa</h3>
            <p>
              Skattesatser, gränser och åldrar kommer från lagtext, Skatteverket,
              Pensionsmyndigheten, Riksgälden och SCB, med datum då vi läste dem.
            </p>
          </li>
          <li>
            <span className="icon">
              <ScaleIcon />
            </span>
            <h3>Kontrollerat mot Skatteverket</h3>
            <p>
              Skatteuträkningen jämförs regelbundet med Skatteverkets egen tjänst för en uppsättning
              påhittade exempel, rad för rad.
            </p>
          </li>
          <li>
            <span className="icon">
              <RangeIcon />
            </span>
            <h3>Intervall, inte löften</h3>
            <p>
              Ingen vet vad avkastningen blir. Du får resultatet för flera antaganden, och kan se
              hur planen hade gått genom historiens börsår.
            </p>
          </li>
          <li>
            <span className="icon">
              <LockIcon />
            </span>
            <h3>Dina siffror är dina</h3>
            <p>
              Uträkningarna görs i din webbläsare. Ingen bankinloggning, ingen spårning och inga
              pengar från banker eller fondbolag.
            </p>
          </li>
        </ul>
      </Reveal>

      <Reveal className="section" id="raknare">
        <div className="section-head">
          <h2 id="h-raknare">Räknare</h2>
          <p>Börja med en fråga, eller bygg hela planen direkt.</p>
        </div>
        <ul className="cards">
          <li className="featured">
            <Link href="/plan/">
              <span className="icon">
                <BridgeIcon />
              </span>
              <span className="text">
                <h3>Hela planen</h3>
                <p>
                  En plan för en eller två personer: lön, sparande på olika konton, alla pensioner
                  och hushållets utgifter, med skatt varje år.
                </p>
              </span>
              <span className="more-link">Bygg din plan</span>
            </Link>
          </li>
          <li>
            <Link href="/nar-kan-jag-sluta-jobba/">
              <span className="icon">
                <CalendarIcon />
              </span>
              <h3>När kan jag sluta jobba?</h3>
              <p>
                Se år för år hur sparande och pensioner räcker om du slutar arbeta vid olika åldrar.
              </p>
              <span className="more-link">Öppna räknaren</span>
            </Link>
          </li>
          <li>
            <Link href="/lonevaxling-eller-isk/">
              <span className="icon">
                <SwapIcon />
              </span>
              <h3>Löneväxling eller ISK?</h3>
              <p>
                Vad ger mest att leva på efter skatt: att växla lön mot tjänstepension eller att
                spara lönen på ISK?
              </p>
              <span className="more-link">Öppna räknaren</span>
            </Link>
          </li>
          <li>
            <Link href="/ga-ner-i-arbetstid/">
              <span className="icon">
                <CalendarIcon />
              </span>
              <h3>Gå ner i arbetstid</h3>
              <p>
                Vad en lägre arbetstid gör med lönen efter skatt och med det som tjänas in till
                allmän pension och tjänstepension.
              </p>
              <span className="more-link">Öppna räknaren</span>
            </Link>
          </li>
          <li>
            <Link href="/isk-skatt/">
              <span className="icon">
                <PiggyIcon />
              </span>
              <h3>ISK-skatt i år</h3>
              <p>
                Hur mycket skatt blir det på ditt investeringssparkonto? Med schablonintäkt och den
                skattefria grundnivån.
              </p>
              <span className="more-link">Öppna räknaren</span>
            </Link>
          </li>
          <li>
            <Link href="/skatt-pa-lon-och-pension/">
              <span className="icon">
                <ReceiptIcon />
              </span>
              <h3>Skatt på lön och pension</h3>
              <p>
                Vad blir kvar efter skatt? Med grundavdrag, jobbskatteavdrag och skattesatserna i
                din kommun.
              </p>
              <span className="more-link">Öppna räknaren</span>
            </Link>
          </li>
        </ul>
      </Reveal>

      <Reveal className="section">
        <div className="split">
          <div className="section-head">
            <p className="eyebrow">Följ din plan</p>
            <h2>Vad krävs för att sluta ett år tidigare?</h2>
            <p>
              Välj året du vill sluta arbeta. Se hur mycket mer du behöver spara, vad planen tål och
              hur du ligger till efter varje avstämning.
            </p>
            <table className="time-cost">
              <caption>Beräknat med mellanantagandet, för exemplet intill</caption>
              <thead>
                <tr>
                  <th scope="col">Sluta arbeta</th>
                  <th scope="col">Extra sparande</th>
                </tr>
              </thead>
              <tbody>
                {up.tidigare.map((t) => (
                  <tr key={t.ar}>
                    <th scope="row">{t.ar}</th>
                    <td>
                      {t.krav.utfall === "haller_redan"
                        ? "0 kr per månad"
                        : t.krav.utfall === "spara_mer"
                          ? `+${t.krav.krPerManad.toLocaleString("sv-SE")} kr per månad`
                          : "Går inte med mer sparande ensamt"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p style={{ marginTop: "1.5rem" }}>
              <Link href="/uppfoljning/#mal" className="button">
                Räkna på exemplet
              </Link>
            </p>
          </div>
          <div className="panel">
            <ul className="kpis" style={{ marginBottom: "1rem" }}>
              <li>
                <span>Mot planen</span>
                <strong>{tecken(up.skillnad)}</strong>
                <small>
                  {up.skillnad >= 0 ? "Före" : "Efter"} planen. Sparande{" "}
                  {formatWholeKr(up.nu * 100)} vid senaste avstämningen.
                </small>
              </li>
              <li>
                <span>Tidigaste år att sluta</span>
                <strong>{up.nyttAr ?? "Inget"}</strong>
                <small>Planen sa {up.planAr ?? "inget år"}.</small>
              </li>
            </ul>
            <ProgressChart bana={up.bana} planensDatum={up.datum} avstamningar={up.avstamningar} />
            <p className="hint">Exempel med påhittade siffror.</p>
          </div>
        </div>
      </Reveal>

      <Reveal className="section" id="konto">
        <div className="section-head">
          <h2>Räkna ut när du kan sluta jobba. Följ vägen dit.</h2>
          <p>Allt är gratis och inget konto behövs. Det du sparar stannar i din webbläsare.</p>
        </div>
        <ul className="proof">
          <li>
            <h3>Nå ditt mål tidigare</h3>
            <p className="proof-figure">
              {tidigare?.krav.utfall === "spara_mer"
                ? `${tidigare.krav.krPerManad.toLocaleString("sv-SE")} kr/mån`
                : "0 kr/mån"}
            </p>
            <p>
              Så mycket mer sparande krävs i exemplet för att kunna sluta ett år tidigare
              {tidigare ? `, ${String(tidigare.ar)}` : ""}.
            </p>
            <Link href="/uppfoljning/#mal">Se uträkningen</Link>
          </li>
          <li>
            <h3>Se vad planen behöver</h3>
            <p className="proof-figure">
              {up.marginal === null ? "–" : `${up.marginal.toLocaleString("sv-SE")} kr/mån`}
            </p>
            <p>
              Så stor är frihetsmarginalen i exemplet med mellanantagandet. Med försiktig avkastning
              är den en annan.
            </p>
            <Link href="/uppfoljning/#mal">Se alla tre antagandena</Link>
          </li>
          <li>
            <h3>Följ din utveckling</h3>
            <p className="proof-figure">
              {Math.abs(Math.round(up.skillnad)).toLocaleString("sv-SE")} kr
            </p>
            <p>
              Så långt {up.skillnad >= 0 ? "före" : "efter"} sin ursprungliga plan ligger sparandet
              i exemplet vid senaste avstämningen.
            </p>
            <Link href="/uppfoljning/#rapport">Se rapporten</Link>
          </li>
        </ul>
        <ul className="plans">
          <li className="highlight">
            <h3>Gratis, utan konto</h3>
            <p className="hint">
              Alla räknare och hela planen. Sparar du en plan hamnar den i din webbläsare, inte hos
              oss, och du kan hämta den som en fil.
            </p>
            <div className="plan-actions">
              <Link href="/plan/" className="button">
                Bygg din plan
              </Link>
              <Link href="/uppfoljning/">Utforska ett interaktivt exempel</Link>
            </div>
            <div className="outcomes">
              <h4>Räkna</h4>
              <ul className="checks">
                <li>
                  <CheckIcon />
                  Bygg en plan för en eller två personer, med tre antaganden om avkastning
                </li>
                <li>
                  <CheckIcon />
                  Granska varje steg i uträkningen, med källa för varje siffra
                </li>
              </ul>
              <h4>Nå ditt mål tidigare</h4>
              <ul className="checks">
                <li>
                  <CheckIcon />
                  Se hur mycket mer per månad som krävs för att sluta ett år du väljer
                </li>
                <li>
                  <CheckIcon />
                  Se när sparandet räcker utan fler insättningar, och hur mycket av dagens sparande
                  planen behöver
                </li>
                <li>
                  <CheckIcon />
                  Se hur många år ett större köp flyttar planen
                </li>
              </ul>
              <h4>Förstå vad planen tål</h4>
              <ul className="checks">
                <li>
                  <CheckIcon />
                  Pröva börsfall, lägre pension och ett längre liv, och historiens börsår
                </li>
                <li>
                  <CheckIcon />
                  Se hur höga utgifter planen håller för, och vad en annan uttagsordning kostar i
                  skatt
                </li>
              </ul>
              <h4>Följ din utveckling</h4>
              <ul className="checks">
                <li>
                  <CheckIcon />
                  Stäm av ditt verkliga sparande och se hur ditt tidigaste år flyttar sig
                </li>
                <li>
                  <CheckIcon />
                  Spara och jämför planer, och se vad nya års regler ändrar
                </li>
              </ul>
            </div>
          </li>
        </ul>
        <p className="plans-note">
          Frihetsplan är gratis och tar inte emot pengar från banker, fondbolag eller annonsörer.
          Koden är öppen.
        </p>
      </Reveal>

      <Reveal className="section">
        <div className="split">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <h2 id="h-visa">Så ser en uträkning ut</h2>
            <p>
              Under varje resultat finns stegen, siffrorna som användes och länkar till källorna.
              Här är skatten på ett investeringssparkonto med {formatKr(isk.varde)} hela året{" "}
              {isk.regelAr}.
            </p>
            <p style={{ marginTop: "1.5rem" }}>
              <Link href="/isk-skatt/" className="button secondary">
                Räkna på ditt eget ISK
              </Link>
            </p>
          </div>
          <div className="panel">
            <dl className="rows">
              <div className="row">
                <dt>Kapitalunderlag</dt>
                <dd>{formatKr(isk.result.kapitalunderlag)}</dd>
              </div>
              <div className="row">
                <dt>Schablonintäkt</dt>
                <dd>{formatKr(isk.result.schablonintakt)}</dd>
              </div>
              <div className="row">
                <dt>Avdrag för den skattefria grundnivån</dt>
                <dd>− {formatKr(isk.result.avdrag)}</dd>
              </div>
              <div className="row">
                <dt>Kvar att beskatta</dt>
                <dd>{formatKr(isk.result.kvarAttBeskatta)}</dd>
              </div>
              <div className="row strong">
                <dt>Skatt</dt>
                <dd>{formatKr(isk.result.skatt)}</dd>
              </div>
            </dl>
            <p className="hint">
              Räknat av samma motor som räknarna använder, med reglerna för {isk.regelAr}.
            </p>
          </div>
        </div>
      </Reveal>
    </>
  );
}
