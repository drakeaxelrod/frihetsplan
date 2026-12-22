import type { Metadata } from "next";
import Link from "next/link";
import { KONTAKTADRESS } from "@/lib/kontakt";

export const metadata: Metadata = {
  title: "Kontakt",
  description: "Rapportera ett fel i en uträkning, lämna ett förslag eller ställ en fråga.",
};

export default function Page() {
  return (
    <article className="prose">
      <h1>Kontakt</h1>
      <p className="lead">
        Hittar du ett fel i en uträkning vill jag veta det. Förslag och frågor är också välkomna.
      </p>
      <h2>På GitHub</h2>
      <p>
        Koden är öppen, och fel och förslag lämnas helst som ett ärende där:{" "}
        <a href="https://github.com/drakeaxelrod/frihetsplan/issues" rel="noopener noreferrer">
          github.com/drakeaxelrod/frihetsplan/issues
        </a>
        . Gäller det ett fel: skriv vilken sida det är, vad du fyllde i och vad du väntade dig.
        Ärenden kan läsas av alla, så använd påhittade siffror i stället för dina egna.
      </p>
      <h2>Med mejl</h2>
      <p>
        Har du inget konto på GitHub, eller vill du inte skriva öppet, går det att mejla{" "}
        <a href={`mailto:${KONTAKTADRESS}`}>{KONTAKTADRESS}</a>. Skriv inga personnummer eller
        kontonummer.
      </p>
      <h2>Bra att veta</h2>
      <p>
        Frihetsplan räknar och förklarar, men ger inte råd om vad du ska göra med dina pengar, och
        sådana frågor går inte att svara på. Läs mer under <Link href="/om/">Om Frihetsplan</Link>.
      </p>
    </article>
  );
}
