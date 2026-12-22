import type { Metadata } from "next";
import Link from "next/link";
import { formatDate } from "@/lib/format";
import { RULES_CHECKED_ON } from "@/lib/rules-status";

export const metadata: Metadata = {
  title: "Om Frihetsplan",
  description: "Vad Frihetsplan är, var siffrorna kommer från och hur vi hanterar dina uppgifter.",
};

export default function Page() {
  return (
    <article className="prose">
      <h1>Om Frihetsplan</h1>
      <p className="lead">
        Frihetsplan räknar på svensk skatt och pension och visar hur varje uträkning går till.
      </p>

      <h2>Information, inte rådgivning</h2>
      <p>
        Vi räknar och förklarar utifrån de uppgifter du själv skriver in och de regler som gäller.
        Vi rekommenderar inga fonder, banker, försäkringar eller andra produkter, och vi säger inte
        vad du ska göra med dina pengar.
      </p>

      <h2>Var siffrorna kommer från</h2>
      <p>
        Varje skattesats, gräns och belopp kommer från en officiell källa: lagtext, Skatteverket,
        Pensionsmyndigheten, Riksgälden, SCB eller regeringens beslut. Under varje resultat kan du
        öppna uträkningen och se vilka siffror som användes, var de kommer ifrån och när vi läste
        dem. Reglerna jämförs regelbundet med källorna, och skatteuträkningen jämförs regelbundet
        med Skatteverkets egen tjänst Räkna ut din skatt för en uppsättning påhittade exempel.{" "}
        <Link href="/kallor/">Alla siffror och deras källor</Link> finns samlade på en sida.
      </p>

      <h2>Dina uppgifter</h2>
      <p>
        Uträkningarna görs i din webbläsare. Det du skriver in i räknarna skickas inte till oss och
        sparas inte hos oss. Det finns inga konton. Sidan använder inga kakor och inga skript från
        andra företag. Läs mer under <Link href="/integritet/">Personuppgifter</Link>.
      </p>

      <h2>Hur uträkningarna kontrolleras</h2>
      <p>
        Varje regel har ett räkneexempel från sin officiella källa som uträkningen måste ge rätt
        svar på. Skatteuträkningen jämförs med Skatteverkets tjänst för påhittade personer, och hela
        planen prövas mot en uppsättning påhittade hushåll där pengarna måste gå ihop varje år. Ett
        schemalagt program jämför siffrorna med källorna, dagligen när nästa års regler publiceras
        och varje vecka annars. Senaste kontrollen var {formatDate(RULES_CHECKED_ON)}.
      </p>
      <p>
        Hittar du ett fel vill vi veta det: <Link href="/kontakt/">rapportera det här</Link>. När en
        uträkning rättas står det i resultatet vilket års regler och vilken kontroll den bygger på.
      </p>

      <h2>Det du sparar</h2>
      <p>
        Planer och avstämningar du sparar ligger i din webbläsare, på din enhet. Under{" "}
        <Link href="/mina-planer/">Mina planer</Link> hämtar du dem som en fil, läser in dem igen
        eller tar bort dem.
      </p>

      <h2>Öppen kod</h2>
      <p>
        Koden, reglerna med sina källor och alla tester finns på{" "}
        <a href="https://github.com/drakeaxelrod/frihetsplan" rel="noopener noreferrer">
          github.com/drakeaxelrod/frihetsplan
        </a>
        .
      </p>

      <h2>Vem som står bakom</h2>
      <p>
        Frihetsplan byggs och drivs av Drake Axelrod som ett eget projekt, inte av ett företag. Du
        når mig under <Link href="/kontakt/">Kontakt</Link>.
      </p>

      <h2>Vad det kostar</h2>
      <p>
        Ingenting. Räknarna, hela planen och uppföljningen är gratis. Frihetsplan tar inte emot
        pengar från banker, fondbolag eller försäkringsbolag och visar ingen reklam.
      </p>
      <p id="stod">
        Vill du bidra till driften går det att ge ett frivilligt bidrag på{" "}
        <a href="https://ko-fi.com/drakeaxelrod" rel="noopener noreferrer">
          Ko-fi
        </a>
        . Ett bidrag ändrar ingenting: allt på sidan är gratis för alla, och ingen får något extra.
        Betalningen sker hos Ko-fi och inte här.
      </p>
    </article>
  );
}
