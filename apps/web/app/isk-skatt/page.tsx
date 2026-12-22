import type { Metadata } from "next";
import { IskCalculator } from "@/components/IskCalculator";

export const metadata: Metadata = {
  title: "ISK-skatt: räkna ut skatten på ditt investeringssparkonto",
  description:
    "Räkna ut schablonintäkt, avdrag för den skattefria grundnivån och skatt på ditt ISK. Varje steg och varje källa visas.",
};

export default function Page() {
  return (
    <>
      <p className="eyebrow">Räknare</p>
      <h1>ISK-skatt: vad blir skatten på ditt investeringssparkonto?</h1>
      <p className="lead">
        Skatten på ett ISK räknas inte på vinsten. Den räknas på en schablonintäkt som bygger på
        kontots värde under året och statslåneräntan. En del av sparandet är skattefritt.
      </p>
      <IskCalculator />
    </>
  );
}
