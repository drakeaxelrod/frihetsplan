import type { Metadata } from "next";
import { PlanSida } from "@/components/PlanSida";

export const metadata: Metadata = {
  title: "Hela planen: en eller två personer, alla pensioner",
  description:
    "Bygg en hel plan för en eller två personer: lön, sparande på olika konton, flera pensioner och hushållets utgifter, med svensk skatt varje år.",
};

export default function Page() {
  return (
    <div className="wide">
      <h1>Hela planen</h1>
      <p className="lead">
        En plan för en eller två personer, med sparande på olika konton och så många pensioner som
        behövs. Skatten räknas ut för varje person och år, och resultatet visas för tre antaganden
        om avkastning.
      </p>
      <PlanSida />
    </div>
  );
}
