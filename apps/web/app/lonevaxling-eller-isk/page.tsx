import type { Metadata } from "next";
import { LonevaxlingCalculator } from "@/components/LonevaxlingCalculator";

export const metadata: Metadata = {
  title: "Löneväxling eller ISK? Räkna på vad som blir kvar efter skatt",
  description:
    "Jämför löneväxling till tjänstepension med att ta ut lönen och spara på ISK. Med arbetsgivarens påslag, skatt nu och vid uttag, och effekten på allmän pension.",
};

export default function Page() {
  return (
    <div className="wide">
      <p className="eyebrow">Räknare</p>
      <h1>Löneväxling eller ISK?</h1>
      <p className="lead">
        Vid löneväxling byter du en del av lönen mot en inbetalning till tjänstepension. Du slipper
        skatt på den delen nu men betalar skatt när pensionen betalas ut. Här jämförs det med att ta
        ut lönen, betala skatt och spara resten på ett investeringssparkonto.
      </p>
      <LonevaxlingCalculator />
    </div>
  );
}
