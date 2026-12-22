import type { Metadata } from "next";
import Link from "next/link";
import { KONTAKTADRESS } from "@/lib/kontakt";

export const metadata: Metadata = {
  title: "Personuppgifter",
  description:
    "Frihetsplan sparar inga uppgifter om dig. Det du skriver in och det du sparar stannar i din webbläsare.",
};

// There are no accounts and no server of our own (ADR 0023): the page says what stays in the
// browser and what the web host sees.
export default function Page() {
  return (
    <article className="prose">
      <h1>Personuppgifter</h1>
      <p className="lead">
        Frihetsplan sparar inga uppgifter om dig. Det du skriver in och det du sparar stannar i din
        webbläsare.
      </p>

      <h2>Det du skriver in</h2>
      <p>
        Uträkningarna görs i din webbläsare. Belopp, ålder, kommun och annat du skriver in skickas
        inte någonstans. Det finns inga konton och ingen inloggning. Sidan använder inga kakor och
        inga skript från andra företag, och besök mäts inte.
      </p>

      <h2>Det som sparas i din webbläsare</h2>
      <ul>
        <li>
          Planer du väljer att spara, och avstämningar mot dem. De ligger i webbläsarens lagring på
          den här enheten tills du tar bort dem.
        </li>
        <li>
          Ett utkast till planen medan fliken är öppen, så att du kan titta på andra sidor och komma
          tillbaka. Det försvinner när du stänger fliken.
        </li>
        <li>Ditt val av ljust eller mörkt läge.</li>
      </ul>
      <p>
        Ingen annan än du kommer åt det. Det följer inte med till en annan enhet, och det försvinner
        om du rensar webbläsarens data. På sidan <Link href="/mina-planer/">Mina planer</Link> kan
        du hämta allt som en fil, läsa in det igen och ta bort det.
      </p>
      <p>
        Om du kopierar en länk till en plan ligger siffrorna i själva länken, i den del av adressen
        som en webbläsare inte skickar till någon server. Den du ger länken till ser dem.
      </p>

      <h2>Vad webbvärden ser</h2>
      <p>
        Cloudflare levererar webbplatsen. Som alla webbvärdar ser de din ip-adress och vilka sidor
        du hämtar. De ser inte vad du skriver in eller sparar.
      </p>

      <h2>Om du mejlar</h2>
      <p>
        Mejl till <a href={`mailto:${KONTAKTADRESS}`}>{KONTAKTADRESS}</a> tas emot av Cloudflare och
        vidarebefordras till en inkorg hos Google. Det du skriver och din adress används för att
        svara och för att rätta fel, och tas bort när ärendet är klart.
      </p>

      <h2>Om du ger ett bidrag</h2>
      <p>
        Länken Stöd projektet går till Ko-fi, ett annat företag. Ingenting skickas dit förrän du
        själv följer länken. Betalar du där är det Ko-fi och betaltjänsten som hanterar dina
        uppgifter, och jag ser det namn och det meddelande du väljer att lämna.
      </p>

      <h2>Ansvarig</h2>
      <p>
        Frihetsplan drivs av Drake Axelrod som ett eget projekt. Frågor om personuppgifter:{" "}
        <a href={`mailto:${KONTAKTADRESS}`}>{KONTAKTADRESS}</a>. Du har rätt att klaga hos
        Integritetsskyddsmyndigheten, imy.se.
      </p>
    </article>
  );
}
