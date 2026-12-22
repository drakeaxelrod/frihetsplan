import Link from "next/link";
import { Logo } from "@/components/icons";
import { formatDate } from "@/lib/format";
import { RULES_CHECKED_ON } from "@/lib/rules-status";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-grid">
          <div>
            <Link href="/" className="brand">
              <Logo />
              Frihetsplan
            </Link>
            <p style={{ marginTop: "1rem" }}>
              Frihetsplan räknar och förklarar. Vi ger inte råd och rekommenderar inga produkter. Vi
              tar inte emot pengar från banker, fondbolag eller försäkringsbolag.
            </p>
            <p>
              Uträkningarna görs i din webbläsare. Dina siffror skickas inte någonstans, och det du
              sparar ligger kvar i din webbläsare.
            </p>
          </div>
          <nav aria-label="Räknare">
            <h2>Räknare</h2>
            <ul>
              <li>
                <Link href="/plan/">Hela planen</Link>
              </li>
              <li>
                <Link href="/uppfoljning/">Uppföljning</Link>
              </li>
              <li>
                <Link href="/nar-kan-jag-sluta-jobba/">När kan jag sluta jobba?</Link>
              </li>
              <li>
                <Link href="/lonevaxling-eller-isk/">Löneväxling eller ISK?</Link>
              </li>
              <li>
                <Link href="/ga-ner-i-arbetstid/">Gå ner i arbetstid</Link>
              </li>
              <li>
                <Link href="/isk-skatt/">ISK-skatt</Link>
              </li>
              <li>
                <Link href="/skatt-pa-lon-och-pension/">Skatt på lön och pension</Link>
              </li>
            </ul>
          </nav>
          <nav aria-label="Om tjänsten">
            <h2>Om tjänsten</h2>
            <ul>
              <li>
                <Link href="/om/">Om Frihetsplan</Link>
              </li>
              <li>
                <Link href="/kallor/">Källor</Link>
              </li>
              <li>
                <Link href="/ordlista/">Ordlista</Link>
              </li>
              <li>
                <Link href="/mina-planer/">Mina planer</Link>
              </li>
              <li>
                <Link href="/integritet/">Personuppgifter</Link>
              </li>
              <li>
                <Link href="/kontakt/">Kontakt</Link>
              </li>
              <li>
                <Link href="/villkor/">Villkor</Link>
              </li>
              <li>
                <a href="https://ko-fi.com/drakeaxelrod" rel="noopener noreferrer">
                  Stöd projektet
                </a>
              </li>
            </ul>
          </nav>
        </div>
        <p className="footer-note">
          Reglerna kontrollerades senast mot de officiella källorna den{" "}
          {formatDate(RULES_CHECKED_ON)}.
        </p>
      </div>
    </footer>
  );
}
