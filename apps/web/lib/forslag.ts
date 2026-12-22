import { inkomstskatt, ore, pensionsaldrar, skattesatserForKommun } from "@frihetsplan/rules";
import { parseKronor } from "./format";
import { kandKommun, parseAlder, type PlanData } from "./plan";

/**
 * Starting points for fields that people often cannot answer straight away. Each is worked
 * out from what the user has already typed and from the rules data; none is a figure of our
 * own. They are offered, never filled in by themselves.
 */

/**
 * What the household lives on today, kronor per month in whole hundreds: every wage after tax
 * less the saving. Null until birth year, wage and kommun are there for everyone with a wage.
 */
export function utgifterIdag(data: PlanData, regelAr: number): number | null {
  if (!kandKommun(regelAr, data.kommun)) return null;
  const satser = skattesatserForKommun(regelAr, data.kommun);
  let perAr = 0;
  let nagonLon = false;
  for (const p of data.personer) {
    const lon = p.lon.trim() === "" ? ore(0) : parseKronor(p.lon);
    const sparande = p.sparande.trim() === "" ? ore(0) : parseKronor(p.sparande);
    if (lon === undefined || sparande === undefined) return null;
    if (lon === 0) continue;
    if (!/^\d{4}$/.test(p.fodelsear.trim())) return null;
    nagonLon = true;
    // Saving that has already stopped at the age given is not taken from the wage.
    const sparaTill = parseAlder(p.sparaTill ?? "");
    const sparar = sparaTill === undefined || sparaTill > regelAr - Number(p.fodelsear.trim());
    const efterSkatt = inkomstskatt(regelAr, {
      fodelsear: Number(p.fodelsear.trim()),
      arbetsinkomst: ore(lon * 12),
      pensionsinkomst: ore(0),
      kommunalSkattesats: satser.kommunalSkattesats,
      begravningsavgiftssats: satser.begravningsavgiftssats,
    }).result.efterSkatt;
    perAr += efterSkatt - (sparar ? sparande * 12 : 0);
  }
  if (!nagonLon || perAr <= 0) return null;
  return Math.floor(perAr / 12 / 100 / 100) * 100;
}

/** The riktålder for a typed birth year, or null when the table does not cover it. */
export function riktalderFor(fodelsear: string): number | null {
  if (!/^\d{4}$/.test(fodelsear.trim())) return null;
  return pensionsaldrar(Number(fodelsear.trim()))?.riktalder ?? null;
}
