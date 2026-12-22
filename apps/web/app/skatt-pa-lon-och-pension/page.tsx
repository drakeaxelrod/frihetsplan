import type { Metadata } from "next";
import { InkomstskattCalculator } from "@/components/InkomstskattCalculator";

export const metadata: Metadata = {
  title: "Skatt på lön och pension: räkna ut vad som blir kvar",
  description:
    "Räkna ut skatt på lön och pension med grundavdrag, jobbskatteavdrag och skattesatserna i din kommun. Varje steg och varje källa visas.",
};

export default function Page() {
  return (
    <>
      <p className="eyebrow">Räknare</p>
      <h1>Skatt på lön och pension: vad blir kvar efter skatt?</h1>
      <p className="lead">
        Skatten beror på din inkomst, din ålder och var du bor. Lön och pension beskattas olika: på
        lön får du jobbskatteavdrag, och från en viss ålder är grundavdraget högre.
      </p>
      <InkomstskattCalculator />
    </>
  );
}
