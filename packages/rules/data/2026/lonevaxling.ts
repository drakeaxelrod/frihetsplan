import type { Figure } from "../../src/figure";

const YEAR = { from: "2026-01-01", to: "2026-12-31" } as const;

const SAL = {
  title: "Socialavgiftslag (2000:980), t.o.m. SFS 2026:493, Sveriges riksdag",
  url: "https://data.riksdagen.se/dokument/sfs-2000-980.text",
  readOn: "2026-12-15",
} as const;

const LONEAVGIFT = {
  title: "Lag (1994:1920) om allmän löneavgift, t.o.m. SFS 2025:1360, Sveriges riksdag",
  url: "https://data.riksdagen.se/dokument/sfs-1994-1920.text",
  readOn: "2026-12-15",
} as const;

const SLP = {
  title:
    "Lag (1991:687) om särskild löneskatt på pensionskostnader, t.o.m. SFS 2019:874, Sveriges riksdag",
  url: "https://data.riksdagen.se/dokument/sfs-1991-687.text",
  readOn: "2026-12-15",
} as const;

const AVKL = {
  title:
    "Lag (1990:661) om avkastningsskatt på pensionsmedel, t.o.m. SFS 2023:761, Sveriges riksdag",
  url: "https://data.riksdagen.se/dokument/sfs-1990-661.text",
  readOn: "2026-12-15",
} as const;

const SFB = {
  title: "Socialförsäkringsbalk (2010:110), t.o.m. SFS 2026:1658, Sveriges riksdag",
  url: "https://data.riksdagen.se/dokument/sfs-2010-110.text",
  readOn: "2026-12-15",
} as const;

/** Figures behind löneväxling for income year 2026. Law text read 2026-12-15. */
export const lonevaxling2026: readonly Figure[] = [
  {
    kind: "scalar",
    id: "arbetsgivaravgift.arbetsgivaravgifter_procent",
    value: "18.80",
    unit: "percent",
    appliesTo: YEAR,
    source: SAL,
    notes:
      '2 kap. 26 §: "Arbetsgivaravgifterna är 18,80 procent av avgiftsunderlaget". The full rate. ' +
      "The full rate. Lower rates that apply to some age groups are not entered; see " +
      "arbetsgivaravgift.alder_utan_full_avgift.",
  },
  {
    kind: "scalar",
    id: "arbetsgivaravgift.alder_utan_full_avgift",
    value: "67",
    unit: "years",
    appliesTo: YEAR,
    source: SAL,
    notes:
      '2 kap. 27 §: "På ersättning till personer som vid årets ingång har fyllt 67 år ska bara ' +
      'ålderspensionsavgiften betalas." The engine does not compute löneväxling for them.',
  },
  {
    kind: "scalar",
    id: "arbetsgivaravgift.allman_loneavgift_procent",
    value: "12.62",
    unit: "percent",
    appliesTo: YEAR,
    source: LONEAVGIFT,
    notes:
      '3 §: "Allmän löneavgift tas ut med 12,62 procent av underlaget och tillfaller staten." ' +
      "Together with the arbetsgivaravgifter this is the 31,42 percent Skatteverket states.",
  },
  {
    kind: "scalar",
    id: "sarskild_loneskatt.pensionskostnader_procent",
    value: "24.26",
    unit: "percent",
    appliesTo: YEAR,
    source: SLP,
    notes:
      '1 §: "Den som utfäst en tjänstepension skall till staten betala särskild löneskatt med ' +
      '24,26 procent på kostnaden för pensionsutfästelsen".',
  },
  {
    kind: "scalar",
    id: "pensionsforsakring.avkastningsskatt.skattesats",
    value: "15",
    unit: "percent",
    appliesTo: YEAR,
    source: AVKL,
    notes:
      '9 §: "Skatten uppgår till 15 procent av skatteunderlaget enligt 3 d § första och fjärde ' +
      'styckena". Paid by the insurer on its pension capital.',
  },
  {
    kind: "scalar",
    id: "pensionsforsakring.avkastningsskatt.golv",
    value: "0.5",
    unit: "percent",
    appliesTo: YEAR,
    source: AVKL,
    notes:
      '3 d §: "Skatteunderlaget är kapitalunderlaget enligt 3 a §, multiplicerat med den ' +
      "genomsnittliga statslåneräntan under kalenderåret närmast före ingången av " +
      'beskattningsåret" and "Skatteunderlaget är dock lägst 0,5 procent av kapitalunderlaget."',
  },
  {
    kind: "scalar",
    id: "pension.intjanandetak_inkomstbasbelopp",
    value: "7.5",
    unit: "multiplier",
    appliesTo: YEAR,
    source: SFB,
    notes:
      '59 kap. 4 §: "till den del summan av dessa överstiger 7,5 inkomstbasbelopp under ' +
      'intjänandeåret (intjänandetaket)".',
  },
  {
    kind: "table",
    id: "pension.pensionsratt_procent",
    values: { inkomstpension: "16", premiepension: "2.5" },
    unit: "percent",
    appliesTo: YEAR,
    source: SFB,
    notes:
      '61 kap. 6 §: "1. för inkomstpension 16 procent av pensionsunderlaget, och 2. för ' +
      'premiepension 2,5 procent av pensionsunderlaget."',
  },
  {
    kind: "scalar",
    id: "sgi.tak_prisbasbelopp",
    value: "10.0",
    unit: "multiplier",
    appliesTo: YEAR,
    source: SFB,
    notes:
      '25 kap. 5 §: "till den del summan av dessa överstiger 10,0 prisbasbelopp." The cap on ' +
      "sjukpenninggrundande inkomst.",
  },
  {
    kind: "scalar",
    id: "statslaneranta.genomsnitt_aret_fore",
    value: "2.36",
    unit: "percent",
    appliesTo: YEAR,
    source: {
      title: "Avkastningsskatt, Skatteverket",
      url: "https://www.skatteverket.se/foretag/drivaforetag/foretagsformer/aktiebolag/avkastningsskatt.4.15532c7b1442f256bae134f5.html",
      readOn: "2026-12-15",
    },
    notes:
      "The average for calendar year 2025, used for avkastningsskatt on pension capital in 2026. " +
      'Quote: "För 2025 var den genomsnittliga statslåneräntan 2,36 procent." Belopp och procent ' +
      '2026: "Genomsnittlig statslåneränta för 2025: 2,36 procent".',
  },
];
