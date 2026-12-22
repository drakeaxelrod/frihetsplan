import type { Metadata } from "next";
import { SlutaJobbaCalculator } from "@/components/SlutaJobbaCalculator";

export const metadata: Metadata = {
  title: "När kan jag sluta jobba? Räkna på sparande, pension och skatt",
  description:
    "Se år för år hur sparande och pensioner räcker om du slutar arbeta vid olika åldrar, med svensk skatt och tre antaganden om avkastning.",
};

export default function Page() {
  return (
    <div className="wide">
      <p className="eyebrow">Räknare</p>
      <h1>När kan jag sluta jobba?</h1>
      <p className="lead">
        Räkna år för år på hur ditt sparande och dina pensioner räcker om du slutar arbeta vid en
        viss ålder. Skatten räknas ut varje år, och resultatet visas för tre antaganden om
        avkastning, inte som ett enda svar.
      </p>
      <SlutaJobbaCalculator />
    </div>
  );
}
