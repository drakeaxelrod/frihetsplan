import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Villkor",
  description:
    "Vad Frihetsplan är och inte är, vem som ansvarar för vad, och vad som gäller för konton.",
};

// Nothing is sold (ADR 0022): the page says what the free service is and is not.
export default function Page() {
  return (
    <article className="prose">
      <h1>Villkor</h1>
      <p className="lead">Frihetsplan är gratis. Ingenting säljs här, och det finns inga konton.</p>

      <h2>Vad tjänsten är och inte är</h2>
      <p>
        Frihetsplan är ett räkneverktyg. Det ger uppskattningar utifrån de uppgifter du själv
        skriver in, de antaganden som visas och de regler som gäller när du räknar. Det är
        information och inte rådgivning: tjänsten säger inte vad du ska göra med dina pengar,
        rekommenderar inga produkter och ger inte sådan finansiell rådgivning som avses i lagen om
        finansiell rådgivning till konsumenter.
      </p>
      <p>
        En prognos är inte ett löfte. Avkastning, skatteregler, pensionsbelopp och dina egna
        förhållanden kan bli annorlunda än i uträkningen. Därför visas resultaten som intervall
        tillsammans med sina antaganden. Resultaten bygger på det du skriver in och blir inte
        riktigare än de uppgifterna är.
      </p>

      <h2>Ansvar</h2>
      <p>
        Reglerna kontrolleras mot de officiella källorna, men det går inte att garantera att varje
        uträkning är fri från fel. Kontrollera med Skatteverket, Pensionsmyndigheten eller en
        rådgivare innan du fattar ett beslut som är svårt att ändra. Tjänsten tillhandahålls som den
        är, utan kostnad, och den som driver den ansvarar inte för förlust som följer av ett beslut
        du har fattat med stöd av en uträkning, så långt lagen tillåter det. Hittar du ett fel:{" "}
        <Link href="/kontakt/">berätta det</Link>, så rättas det.
      </p>

      <h2>Det du sparar</h2>
      <p>
        Planer du sparar ligger i din egen webbläsare och ingen annanstans. De försvinner om du
        rensar webbläsarens data, så hämta en fil under{" "}
        <Link href="/mina-planer/">Mina planer</Link> om du vill ha dem kvar. Tjänsten kan ändras
        eller läggas ned. Läs också <Link href="/integritet/">Personuppgifter</Link>.
      </p>
    </article>
  );
}
