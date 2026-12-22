import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Ordlista: orden som används i uträkningarna",
  description:
    "Vad ISK, schablonintäkt, riktålder, tjänstepension, bron och de andra orden på Frihetsplan betyder.",
};

const ORD: readonly { ord: string; text: string; lank?: { href: string; text: string } }[] = [
  {
    ord: "Allmän pension",
    text: "Pensionen från staten. Den består av inkomstpension och premiepension, och för den som har låg pension även garantipension.",
  },
  {
    ord: "Avkastning, real",
    text: "Hur mycket sparandet växer per år efter att prisökningarna är borträknade. Allt på sidan räknas så, i dagens penningvärde.",
  },
  {
    ord: "Avstämning",
    text: "Vad dina konton var värda en viss dag, som du själv skriver in. Med flera avstämningar syns hur sparandet går mot planen.",
    lank: { href: "/uppfoljning/", text: "Uppföljning" },
  },
  {
    ord: "Bron",
    text: "Åren mellan att lönen upphör och att pensionerna börjar betalas ut. Under dem lever du på ditt eget sparande.",
    lank: { href: "/plan/", text: "Hela planen" },
  },
  {
    ord: "Coast FIRE",
    text: "Ett läge där det som redan är sparat räcker utan fler insättningar, om du fortsätter arbeta och lönen täcker utgifterna fram till det år du har tänkt sluta. Det betyder inte att du kan sluta arbeta i dag.",
  },
  {
    ord: "Dagens penningvärde",
    text: "Belopp omräknade så att en krona om trettio år köper lika mycket som en krona i dag. Det gör att framtida belopp går att jämföra med dagens lön och utgifter.",
  },
  {
    ord: "FIRE",
    text: "Financial Independence, Retire Early: att ha så mycket sparat att du kan sluta arbeta före den vanliga pensionsåldern.",
  },
  {
    ord: "Fondkonto, vanligt (aktie- och fondkonto, depå)",
    text: "Ett konto där vinsten beskattas när du säljer. Skatten beror på hur mycket av det sålda som är vinst.",
  },
  {
    ord: "Frihetsmarginal",
    text: "Skillnaden mellan det du sparar per månad och det lägsta sparande som gör att planen håller. Ett minus betyder att det saknas.",
  },
  {
    ord: "Grundavdrag",
    text: "En del av inkomsten som inte beskattas. Det är högre från en viss ålder, vilket gör att samma pension ger mer kvar efter skatt då.",
    lank: { href: "/skatt-pa-lon-och-pension/", text: "Skatt på lön och pension" },
  },
  {
    ord: "ISK (investeringssparkonto)",
    text: "Ett konto där skatten inte räknas på vinsten utan på en schablonintäkt som bygger på kontots värde och statslåneräntan. En del av sparandet är skattefritt.",
    lank: { href: "/isk-skatt/", text: "ISK-skatt" },
  },
  {
    ord: "Kapitalförsäkring",
    text: "En försäkring som sparandet ligger i. Den beskattas på ett liknande sätt som ett ISK, och skatten dras inne i försäkringen.",
  },
  {
    ord: "Löneväxling",
    text: "Att avstå en del av lönen före skatt mot att arbetsgivaren betalar in mer till tjänstepensionen.",
    lank: { href: "/lonevaxling-eller-isk/", text: "Löneväxling eller ISK?" },
  },
  {
    ord: "Pensionsprognos",
    text: "Vad en pension väntas bli per månad, före skatt, i dagens penningvärde. Den färdiga prognosen hos minPension utgår från att du tjänar in pension fram till månaden före uttaget.",
  },
  {
    ord: "Riktålder",
    text: "Den ålder som pensionssystemets åldersgränser utgår från. Den beror på vilket år du är född.",
    lank: { href: "/nar-kan-jag-sluta-jobba/", text: "När kan jag sluta jobba?" },
  },
  {
    ord: "Schablonintäkt",
    text: "Det belopp som skatten på ett ISK räknas på. Det är inte vad kontot faktiskt har gett.",
    lank: { href: "/isk-skatt/", text: "ISK-skatt" },
  },
  {
    ord: "Statslåneränta",
    text: "Räntan som staten lånar till. Dess nivå i slutet av november året före styr schablonintäkten på ISK och kapitalförsäkring.",
  },
  {
    ord: "Tidigaste slutår",
    text: "Det första år du kan sluta arbeta utan att pengarna tar slut före planens sista år, med ett visst antagande om avkastning.",
  },
  {
    ord: "Tjänstepension",
    text: "Pension som arbetsgivaren betalar in till. Många har den genom ett kollektivavtal, och avtalen har egna regler för när och hur länge den kan tas ut.",
  },
  {
    ord: "Uttagsordning",
    text: "I vilken ordning kontona töms när lönen har upphört. Ordningen påverkar skatten eftersom kontona beskattas olika.",
    lank: { href: "/uppfoljning/#uttag", text: "Uttag i exemplet" },
  },
];

export default function Page() {
  return (
    <article className="prose">
      <p className="eyebrow">Ordlista</p>
      <h1>Orden som används i uträkningarna</h1>
      <p className="lead">
        Korta förklaringar av de ord som återkommer på sidan. Belopp, procentsatser och åldrar står
        inte här: de ändras varje år och finns med sina källor under{" "}
        <Link href="/kallor/">Källor</Link>.
      </p>
      <dl className="glossary">
        {ORD.map((o) => (
          <div key={o.ord}>
            <dt>{o.ord}</dt>
            <dd>
              {o.text}
              {o.lank ? (
                <>
                  {" "}
                  <Link href={o.lank.href}>{o.lank.text}</Link>
                </>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
