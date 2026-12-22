import { projiceraHushall, tidigasteSlutaJobbaAr } from "@frihetsplan/sim";
import { SENASTE_SLUTALDER, tolka, type PlanData } from "./plan";

export interface Sammanfattning {
  readonly regelAr: number;
  /** With the middle return assumption and the ages typed into the plan. */
  readonly haller: boolean;
  readonly forstaUnderskottAr: number | null;
  readonly tillAr: number;
  /** The earliest year everyone can stop, middle return; null if none up to the latest age. */
  readonly tidigasteAr: number | null;
  /** Income tax and tax on the savings over the whole plan, öre. */
  readonly summaSkatt: number;
}

/**
 * The few figures used to compare saved plans and to show what a new year's rules change.
 * Null if the plan is not complete enough to calculate.
 */
export function sammanfatta(
  data: PlanData,
  regelAr: number,
  startAr: number = regelAr,
): Sammanfattning | null {
  const tolkning = tolka(data, regelAr, startAr);
  if (!tolkning.ok) return null;
  const { hushall, avkastning, borsfall } = tolkning.plan;
  const [, realAvkastning] = avkastning;
  try {
    const { result } = projiceraHushall({
      ...hushall,
      realAvkastning,
      ...(borsfall === null ? {} : { borsfall }),
    });
    const senast = Math.min(
      hushall.tillAr,
      Math.max(...hushall.personer.map((p) => p.fodelsear + SENASTE_SLUTALDER)),
    );
    return {
      regelAr,
      haller: result.haller,
      forstaUnderskottAr: result.forstaUnderskottAr,
      tillAr: hushall.tillAr,
      tidigasteAr:
        senast < startAr
          ? null
          : tidigasteSlutaJobbaAr({ ...hushall, realAvkastning }, startAr, senast),
      summaSkatt: result.summaSkatt,
    };
  } catch {
    return null;
  }
}
