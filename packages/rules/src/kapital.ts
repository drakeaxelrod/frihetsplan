/**
 * Inkomstslaget kapital for one person and year, for the kinds of capital income the engine
 * knows: schablonintäkter (ISK, funds), gains and losses on market-listed shares and fund
 * units, and the deduction for the skattefria grundnivån.
 *
 * Law: inkomstskattelagen 41 kap. 12 § (surplus or deficit), 48 kap. 20 and 20 a §§ (losses),
 * 65 kap. 7 § (tax on a surplus), 67 kap. 10 § (skattereduktion for a deficit). Read
 * 2026-12-15. Checked line by line against Skatteverket's calculator "Räkna ut din skatt".
 *
 * Not modelled: interest income and expenses, unlisted holdings, funds that hold only Swedish
 * fordringsrätter (their losses are deductible in full), property.
 */
import { percentFigure, percentTable, sekFigure } from "./data";
import {
  addOre,
  applyRate,
  maxOre,
  minOre,
  ore,
  rateToString,
  roundToUnit,
  subOre,
  type Ore,
} from "./money";
import type { Traced } from "./trace";

const ONE_KRONA = ore(100);
const ZERO = ore(0);

export interface KapitalInput {
  /** Schablonintäkter on ISK and on fund units, together. */
  readonly schablonintakter: Ore;
  /** Gains on market-listed shares and fund units. */
  readonly vinster: Ore;
  /** Losses on market-listed shares and fund units. */
  readonly forluster: Ore;
  /** The deduction for the skattefria grundnivån (see `skattefriGrundnivaAvdrag`). */
  readonly grundnivaAvdrag: Ore;
  /** Income tax left after the reductions that come first: the most a reduction here can be. */
  readonly tillgangligSkatt: Ore;
}

export interface Kapital {
  /** Losses set against gains in full. */
  readonly kvittadForlust: Ore;
  /** The deductible share of the loss that gains did not cover. */
  readonly forlustavdrag: Ore;
  /** Positive part of the net: taxed. */
  readonly overskott: Ore;
  /** Negative part of the net, as a positive amount: gives a skattereduktion. */
  readonly underskott: Ore;
  readonly skatt: Ore;
  readonly skattereduktion: Ore;
}

export function kapitalbeskattning(year: number, input: KapitalInput): Traced<Kapital> {
  if (Object.values(input).some((v) => v < 0)) throw new RangeError("Amounts cannot be negative");
  const kvittadForlust = minOre(input.vinster, input.forluster);
  const nettovinst = subOre(input.vinster, kvittadForlust);
  const restforlust = subOre(input.forluster, kvittadForlust);
  const forlustprocent = percentFigure(year, "af.forlust.avdrag_procent");
  const forlustavdrag = applyRate(restforlust, forlustprocent, "floor");

  const inkomster = addOre(input.schablonintakter, nettovinst);
  const avdrag = addOre(forlustavdrag, input.grundnivaAvdrag);
  const overskott = maxOre(subOre(inkomster, avdrag), ZERO);
  const underskott = maxOre(subOre(avdrag, inkomster), ZERO);

  const skattesats = percentFigure(year, "kapital.skattesats");
  const skatt = applyRate(overskott, skattesats, "floor");

  // 67 kap. 10 §: the part of the deficit that corresponds to the grundnivå deduction always
  // gives the higher rate; the rest gives it up to a limit and a lower rate above.
  const procent = percentTable(year, "kapital.underskott.skattereduktion_procent");
  const grans = sekFigure(year, "kapital.underskott.grans");
  const avGrundniva = minOre(underskott, input.grundnivaAvdrag);
  const ovrigt = subOre(underskott, avGrundniva);
  const underGrans = minOre(ovrigt, grans);
  const overGrans = subOre(ovrigt, underGrans);
  const beraknad = roundToUnit(
    addOre(
      applyRate(addOre(avGrundniva, underGrans), procent("upp_till_grans"), "floor"),
      applyRate(overGrans, procent("over_grans"), "floor"),
    ),
    ONE_KRONA,
    "floor",
  );
  const skattereduktion = minOre(beraknad, input.tillgangligSkatt);

  return {
    result: { kvittadForlust, forlustavdrag, overskott, underskott, skatt, skattereduktion },
    trace: [
      {
        kind: "kapital.netto",
        year,
        figures: [
          "af.forlust.avdrag_procent",
          "kapital.skattesats",
          "kapital.underskott.skattereduktion_procent",
          "kapital.underskott.grans",
        ],
        inputs: {
          schablonintakter: input.schablonintakter,
          vinster: input.vinster,
          forluster: input.forluster,
          kvittad_forlust: kvittadForlust,
          forlustavdrag,
          forlustprocent: rateToString(forlustprocent),
          grundniva_avdrag: input.grundnivaAvdrag,
          overskott,
          underskott,
          skatt,
          skattereduktion_beraknad: beraknad,
          tillganglig_skatt: input.tillgangligSkatt,
        },
        output: subOre(skatt, skattereduktion),
      },
    ],
  };
}
