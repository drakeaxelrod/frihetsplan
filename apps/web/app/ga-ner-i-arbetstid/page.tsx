import type { Metadata } from "next";
import { DeltidCalculator } from "@/components/DeltidCalculator";

export const metadata: Metadata = {
  title: "Gå ner i arbetstid: vad händer med lön och pension?",
  description:
    "Jämför heltid med deltid för ett år: lön efter skatt, pensionsrätt till allmän pension och arbetsgivarens inbetalning till tjänstepensionen.",
};

export default function Page() {
  return (
    <div className="wide">
      <p className="eyebrow">Räknare</p>
      <h1>Vad kostar det att gå ner i arbetstid?</h1>
      <p className="lead">
        Jämför heltid med en lägre arbetstid under ett år: vad som blir kvar efter skatt, och vad
        som tjänas in till allmän pension och tjänstepension.
      </p>
      <DeltidCalculator />
    </div>
  );
}
