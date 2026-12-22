import { formatDate } from "@/lib/format";
import { RULES_CHECKED_ON } from "@/lib/rules-status";

/** The standard text under every result (docs/compliance.md). */
export function Disclaimer() {
  return (
    <p className="disclaimer">
      Det här är en uträkning utifrån dina uppgifter och de regler som gäller för året. Det är inte
      rådgivning. Regler ändras, och din slutliga skatt beror på hela din deklaration. Kontrollera
      med Skatteverket eller en rådgivare innan du fattar ett beslut som är svårt att ändra.
      Reglerna kontrollerades senast mot de officiella källorna den {formatDate(RULES_CHECKED_ON)}.
    </p>
  );
}
