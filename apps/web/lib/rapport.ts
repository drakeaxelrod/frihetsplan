import {
  milstolpar,
  sparkravForAr,
  sparutrymme,
  stresstester,
  tidigasteAr,
  type Milstolpe,
  type Stresstest,
} from "./malbild";
import { tolka, type PlanData } from "./plan";
import { hushallMedAvstamning, lage, planbana, type Avstamning } from "./uppfoljning";

/**
 * The report for a check-in: what has changed since the previous one, where the plan stands
 * now, and what it is most sensitive to. Everything is taken from the same calculations as
 * the rest of the tracking page; the report only puts them side by side for two dates.
 */
export interface Frihetsrapport {
  readonly datum: string;
  readonly forraDatum: string | null;
  /** Kronor in the plan's accounts at the check-in. */
  readonly nu: number;
  /** Change since the previous check-in, and its two parts when the deposits are known. */
  readonly forandring: number | null;
  readonly insatt: number | null;
  readonly varde: number | null;
  /** Kronor ahead of (or, negative, behind) the plan's middle course on that day. */
  readonly motPlanen: number;
  /** The earliest year to stop with what the accounts hold, now and at the previous check-in. */
  readonly tidigastNu: number | null;
  readonly tidigastForra: number | null;
  /** The year the wage stops in the plan. */
  readonly malAr: number;
  /**
   * Room in the monthly saving with the middle assumption, kronor: positive is room, negative
   * is what is missing, null when more saving alone is not enough.
   */
  readonly marginal: number | null;
  /** Milestones reached now that were not reached at the previous check-in. */
  readonly nyaMilstolpar: readonly Milstolpe["id"][];
  /** The first milestone not yet reached, and what is missing for it in kronor. */
  readonly nastaMilstolpe: { readonly id: Milstolpe["id"]; readonly saknas: number } | null;
  /** The stress test the plan does worst in: one that fails, else the one that costs most years. */
  readonly svagast: Stresstest | null;
}

export function frihetsrapport(
  plan: PlanData,
  regelAr: number,
  planensDatum: string,
  avstamningar: readonly Avstamning[],
): Frihetsrapport | null {
  const sorted = [...avstamningar].sort((a, b) => a.datum.localeCompare(b.datum));
  const senaste = sorted.at(-1);
  const forra = sorted.at(-2) ?? null;
  const tolkning = tolka(plan, regelAr);
  const bana = planbana(plan, regelAr, Number(planensDatum.slice(0, 4)));
  if (senaste === undefined || !tolkning.ok || bana === null) return null;
  const [forsiktigAvkastning] = tolkning.plan.avkastning;
  const hushall = hushallMedAvstamning(plan, regelAr, senaste);
  const l = lage(bana, planensDatum, sorted);
  if (hushall === null || l === null) return null;
  const forsiktigt = { ...hushall, realAvkastning: forsiktigAvkastning };
  const fore = forra === null ? null : hushallMedAvstamning(plan, regelAr, forra);

  const malAr = Math.max(
    hushall.startAr,
    ...hushall.personer.filter((p) => p.lonPerAr > 0).map((p) => p.fodelsear + p.slutaJobbaAlder),
  );
  const utrymme = sparutrymme(hushall);
  const krav = utrymme.krav === null ? sparkravForAr(hushall, malAr) : null;
  const milNu = milstolpar(hushall, forsiktigt);
  const milForra =
    fore === null ? null : milstolpar(fore, { ...fore, realAvkastning: forsiktigAvkastning });
  const nasta = milNu.find((m) => !m.nadd && m.saknas !== null) ?? null;
  const tester = stresstester(hushall).filter((t) => t.id !== "plan");
  const misslyckade = tester.filter((t) => !t.haller).sort((a, b) => a.sistaAr - b.sistaAr);
  const dyraste = [...tester].sort(
    (a, b) => (b.tidigasteAr ?? Infinity) - (a.tidigasteAr ?? Infinity),
  );
  const insatt = l.sedanSist?.insatt ?? null;
  const forandring = l.sedanSist?.forandring ?? null;

  return {
    datum: senaste.datum,
    forraDatum: forra?.datum ?? null,
    nu: l.nu,
    forandring,
    insatt,
    varde: forandring === null || insatt === null ? null : forandring - insatt,
    motPlanen: l.skillnad,
    tidigastNu: tidigasteAr(hushall),
    tidigastForra: fore === null ? null : tidigasteAr(fore),
    malAr,
    marginal:
      utrymme.krav !== null
        ? utrymme.nu - utrymme.krav
        : krav?.utfall === "spara_mer"
          ? -krav.krPerManad
          : null,
    nyaMilstolpar:
      milForra === null
        ? []
        : milNu
            .filter((m) => m.nadd && milForra.find((x) => x.id === m.id)?.nadd === false)
            .map((m) => m.id),
    // The milestones count in öre; the report is in kronor like the check-ins.
    nastaMilstolpe:
      nasta?.saknas == null ? null : { id: nasta.id, saknas: Math.round(nasta.saknas / 100) },
    svagast: misslyckade[0] ?? dyraste[0] ?? null,
  };
}
