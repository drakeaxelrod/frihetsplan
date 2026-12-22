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
      <p>
        Mejla <a href={`mailto:${KONTAKTADRESS}`}>{KONTAKTADRESS}</a>. Gäller det ett fel: skriv
        vilken sida det är, vad du fyllde i och vad du väntade dig. Skriv inga personnummer eller
        kontonummer.
      </p>
      <h2>Bra att veta</h2>
      <p>
        Frihetsplan räknar och förklarar, men ger inte råd om vad du ska göra med dina pengar, och
        sådana frågor går inte att svara på. Läs mer under <Link href="/om/">Om Frihetsplan</Link>.
      </p>
      <p>
        Koden är öppen. Fel och förslag går också att lämna där:{" "}
        <a href="https://github.com/drakeaxelrod/frihetsplan" rel="noopener noreferrer">
          github.com/drakeaxelrod/frihetsplan
        </a>
        .
      </p>
    </article>
  );
}
