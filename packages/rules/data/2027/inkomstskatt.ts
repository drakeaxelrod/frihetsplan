import type { Figure } from "../../src/figure";

const YEAR = { from: "2027-01-01", to: "2027-12-31" } as const;
const READ = "2026-12-14";

const SKIKTGRANS = {
  title:
    "Förordning (2026:1919) om skiktgräns för statlig inkomstskatt för beskattningsåret 2027, Svensk författningssamling",
  url: "https://svenskforfattningssamling.se/sites/default/files/sfs/2026-11/SFS2026-1919.pdf",
  readOn: READ,
} as const;

const SKATTESATSER = {
  title: "Skattesatser per kommun (öppna data), år 2027, Skatteverket",
  url: "https://skatteverket.entryscape.net/rowstore/dataset/c67b320b-ffee-4876-b073-dd9236cd2a99?%C3%A5r=2027",
  readOn: READ,
} as const;

const IL = {
  title: "Inkomstskattelag (1999:1229), t.o.m. SFS 2026:2136, Sveriges riksdag",
  url: "https://data.riksdagen.se/dokument/sfs-1999-1229.text",
  readOn: READ,
} as const;

const APL = {
  title: "Lag (1994:1744) om allmän pensionsavgift, t.o.m. SFS 2025:381, Sveriges riksdag",
  url: "https://data.riksdagen.se/dokument/sfs-1994-1744.text",
  readOn: READ,
} as const;

const PS = {
  title: "Lag (2025:986) om public service, t.o.m. SFS 2025:1448, Sveriges riksdag",
  url: "https://data.riksdagen.se/dokument/sfs-2025-986.text",
  readOn: READ,
} as const;

/**
 * Income tax figures for income year 2027 (the base amounts are in index.ts).
 *
 * Skatteverket had not published "Belopp och procent 2027" or the 2027 technical description
 * of the tax tables on the read date. The figures come from the law text as consolidated
 * through SFS 2026:2136, the ordinance on the skiktgräns, and Skatteverket's open data. The
 * engine built on them reproduces Skatteverket's published tax table 32 for 2027.
 *
 * Tables from the law keep the law's own numbers. Where the law says "minskat med", the value
 * is written with a minus sign, so that every row reads: (prisbasbelopp value x prisbasbelopp)
 * + (procent value x income).
 */
export const inkomstskatt2027: readonly Figure[] = [
  {
    kind: "scalar",
    id: "inkomstskatt.skiktgrans",
    value: "660300",
    unit: "SEK",
    appliesTo: YEAR,
    source: SKIKTGRANS,
    notes:
      'Quote: "Regeringen fastställer enligt 65 kap. 5 § inkomstskattelagen (1999:1229) ' +
      'skiktgränsen till 660 300 kronor för beskattningsåret 2027."',
  },
  {
    kind: "scalar",
    id: "inkomstskatt.statlig_skattesats",
    value: "20",
    unit: "percent",
    appliesTo: YEAR,
    source: IL,
    notes:
      '65 kap. 5 §: "För fysiska personer är den statliga inkomstskatten på beskattningsbara ' +
      "förvärvsinkomster 20 procent av den del av den beskattningsbara förvärvsinkomsten som " +
      'överstiger en skiktgräns."',
  },
  {
    kind: "scalar",
    id: "inkomstskatt.statlig_minsta_underlag",
    value: "200",
    unit: "SEK",
    appliesTo: YEAR,
    source: IL,
    notes:
      '65 kap. 2 §: "Statlig inkomstskatt beräknas bara om underlaget för skatten är minst 200 ' +
      'kronor." Applied to the part above the skiktgräns, as Skatteverket did for 2026.',
  },
  {
    kind: "table",
    id: "grundavdrag.granser",
    values: { g1: "0.99", g2: "2.72", g3: "3.11", g4: "7.88" },
    unit: "multiplier",
    appliesTo: YEAR,
    source: IL,
    notes:
      "63 kap. 3 §, the limits of the intervals of fastställd förvärvsinkomst, in prisbasbelopp: " +
      '"överstiger inte 0,99", "överstiger 0,99 men inte 2,72", "överstiger 2,72 men inte 3,11", ' +
      '"överstiger 3,11 men inte 7,88", "överstiger 7,88 prisbasbelopp".',
  },
  {
    kind: "table",
    id: "grundavdrag.prisbasbelopp",
    values: { lagst: "0.423", hogst: "0.77", slut: "0.293" },
    unit: "multiplier",
    appliesTo: YEAR,
    source: IL,
    notes:
      '63 kap. 3 §: "0,423 prisbasbelopp" (first two intervals), "0,77 prisbasbelopp" (third and ' +
      'fourth), "0,293 prisbasbelopp" (last).',
  },
  {
    kind: "table",
    id: "grundavdrag.procent",
    values: { okning: "20", minskning: "10" },
    unit: "percent",
    appliesTo: YEAR,
    source: IL,
    notes:
      '63 kap. 3 §: "ökat med 20 procent av det belopp med vilket den fastställda ' +
      'förvärvsinkomsten överstiger 0,99 prisbasbelopp" and "minskat med 10 procent av det belopp ' +
      'med vilket den fastställda förvärvsinkomsten överstiger 3,11 prisbasbelopp".',
  },
  {
    kind: "scalar",
    id: "grundavdrag.forhojt.alder",
    value: "67",
    unit: "years",
    appliesTo: YEAR,
    source: IL,
    notes:
      '63 kap. 3 a § in the version in force from 2027-01-01 (lag 2025:1374): "För dem som vid ' +
      "beskattningsårets ingång har fyllt 67 år är grundavdraget beloppet enligt 3 § med tillägg " +
      'av följande särskilda belopp." Skatteverket, "Grundavdrag": "du som är född 1960 eller ' +
      'senare får det förhöjda grundavdraget från det år du fyller 68 år".',
  },
  {
    kind: "table",
    id: "grundavdrag.forhojt.granser",
    values: {
      g01: "0.91",
      g02: "1.11",
      g03: "1.965",
      g04: "2.72",
      g05: "3.11",
      g06: "3.24",
      g07: "5.00",
      g08: "7.88",
      g09: "8.08",
      g10: "11.16",
      g11: "12.84",
    },
    unit: "multiplier",
    appliesTo: YEAR,
    source: IL,
    notes:
      "63 kap. 3 a §: upper limits of the first eleven intervals of fastställd förvärvsinkomst, " +
      "in prisbasbelopp. The twelfth interval is everything above 12,84.",
  },
  {
    kind: "table",
    id: "grundavdrag.forhojt.prisbasbelopp",
    values: {
      rad01: "0.687",
      rad02: "0.885",
      rad03: "0.600",
      rad04: "0.333",
      rad05: "-0.212",
      rad06: "-0.523",
      rad07: "-0.073",
      rad08: "0.017",
      rad09: "0.703",
      rad10: "2.732",
      rad11: "9.651",
      rad12: "1.691",
    },
    unit: "multiplier",
    appliesTo: YEAR,
    source: IL,
    notes:
      "63 kap. 3 a §, the prisbasbelopp term of the särskilda beloppet for each of the twelve " +
      'intervals. Rows 5 to 7 read "minskat med 0,212 / 0,523 / 0,073 prisbasbelopp" in the law ' +
      "and are written negative here.",
  },
  {
    kind: "table",
    id: "grundavdrag.forhojt.procent",
    values: {
      rad01: "0",
      rad02: "-20",
      rad03: "5.7",
      rad04: "19.49",
      rad05: "39.49",
      rad06: "49.49",
      rad07: "35.6",
      rad08: "33.8",
      rad09: "25.1",
      rad10: "0",
      rad11: "-62",
      rad12: "0",
    },
    unit: "percent",
    appliesTo: YEAR,
    source: IL,
    notes:
      "63 kap. 3 a §, the percentage of the whole fastställda förvärvsinkomsten in each interval " +
      '(not of the excess over a limit). Rows 2 and 11 read "minskat med 20 procent" and "minskat ' +
      'med 62 procent" and are written negative. Rows 1, 10 and 12 have no percentage term.',
  },
  {
    kind: "table",
    id: "jobbskatteavdrag.granser",
    values: { g1: "0.91", g2: "3.24", g3: "8.08" },
    unit: "multiplier",
    appliesTo: YEAR,
    source: IL,
    notes:
      '67 kap. 7 §: arbetsinkomst "överstiger inte 0,91", "överstiger 0,91 men inte 3,24", ' +
      '"överstiger 3,24 men inte 8,08", "överstiger 8,08 prisbasbelopp".',
  },
  {
    kind: "table",
    id: "jobbskatteavdrag.prisbasbelopp",
    values: { steg2: "0.91", steg3: "1.813", tak: "3.027" },
    unit: "multiplier",
    appliesTo: YEAR,
    source: IL,
    notes:
      '67 kap. 7 §: "summan av 0,91 prisbasbelopp och 38,74 procent av arbetsinkomsterna mellan ' +
      '0,91 och 3,24 prisbasbelopp", "summan av 1,813 prisbasbelopp och 25,1 procent av ' +
      'arbetsinkomsterna mellan 3,24 och 8,08 prisbasbelopp", "skillnaden mellan 3,027 ' +
      'prisbasbelopp och grundavdraget".',
  },
  {
    kind: "table",
    id: "jobbskatteavdrag.procent",
    values: { steg2: "38.74", steg3: "25.1" },
    unit: "percent",
    appliesTo: YEAR,
    source: IL,
    notes: "67 kap. 7 §. Same quotes as jobbskatteavdrag.prisbasbelopp.",
  },
  {
    kind: "scalar",
    id: "jobbskatteavdrag.senior.alder",
    value: "66",
    unit: "years",
    appliesTo: YEAR,
    source: IL,
    notes:
      '67 kap. 8 § as consolidated through SFS 2026:2136: "För dem som vid beskattningsårets ' +
      'ingång har fyllt 66 år". UNSETTLED for 2027: Skatteverket wrote that a proposal to raise ' +
      "this age was pending. If it is enacted, this value changes and so does the tax for people " +
      "born 1960 who work in 2027. See README.md.",
  },
  {
    kind: "table",
    id: "jobbskatteavdrag.senior.granser",
    values: { g1: "1.75", g2: "5.24" },
    unit: "multiplier",
    appliesTo: YEAR,
    source: IL,
    notes:
      '67 kap. 8 §: "överstiger inte 1,75 prisbasbelopp", "överstiger 1,75 men inte 5,24 ' +
      'prisbasbelopp", "överstiger 5,24 prisbasbelopp".',
  },
  {
    kind: "table",
    id: "jobbskatteavdrag.senior.prisbasbelopp",
    values: { steg2: "0.2635", tak: "0.6293" },
    unit: "multiplier",
    appliesTo: YEAR,
    source: IL,
    notes:
      '67 kap. 8 §: "summan av 0,2635 prisbasbelopp och 7 procent av arbetsinkomsterna", "0,6293 ' +
      'prisbasbelopp".',
  },
  {
    kind: "table",
    id: "jobbskatteavdrag.senior.procent",
    values: { steg1: "22", steg2: "7" },
    unit: "percent",
    appliesTo: YEAR,
    source: IL,
    notes: '67 kap. 8 §: "22 procent av arbetsinkomsterna", "7 procent av arbetsinkomsterna".',
  },
  {
    kind: "table",
    id: "skattereduktion_forvarvsinkomst.granser",
    values: { nedre: "40000", ovre: "240000" },
    unit: "SEK",
    appliesTo: YEAR,
    source: IL,
    notes:
      '67 kap. 46-47 §§: "om den beskattningsbara förvärvsinkomsten är högre än 40 000 kronor"; ' +
      '"mellan 40 000 kronor och 240 000 kronor".',
  },
  {
    kind: "scalar",
    id: "skattereduktion_forvarvsinkomst.procent",
    value: "0.75",
    unit: "percent",
    appliesTo: YEAR,
    source: IL,
    notes:
      '67 kap. 47 §: "ska skattereduktionen uppgå till 0,75 procent av skillnaden mellan den ' +
      'beskattningsbara förvärvsinkomsten och 40 000 kronor".',
  },
  {
    kind: "scalar",
    id: "skattereduktion_forvarvsinkomst.hogst",
    value: "1500",
    unit: "SEK",
    appliesTo: YEAR,
    source: IL,
    notes: '67 kap. 47 §: "Skattereduktion enligt 46 § ska uppgå till 1 500 kronor".',
  },
  {
    kind: "scalar",
    id: "pensionsavgift.procent",
    value: "7",
    unit: "percent",
    appliesTo: YEAR,
    source: APL,
    notes: '2 §: "betala allmän pensionsavgift med 7 procent".',
  },
  {
    kind: "scalar",
    id: "pensionsavgift.tak_inkomstbasbelopp",
    value: "8.07",
    unit: "multiplier",
    appliesTo: YEAR,
    source: APL,
    notes:
      '3 §: "bortses från inkomst av anställning och inkomst av annat förvärvsarbete till den del ' +
      'summan av inkomsterna överstiger 8,07 gånger det för året gällande inkomstbasbeloppet".',
  },
  {
    kind: "scalar",
    id: "pensionsavgift.lagsta_inkomst_procent_av_prisbasbelopp",
    value: "42.3",
    unit: "percent",
    appliesTo: YEAR,
    source: APL,
    notes:
      '4 §: "Avgift ska inte betalas av den som har sådana inkomster som avses i 3 §, om ' +
      'inkomsterna understiger 42,3 procent av det för året gällande prisbasbeloppet".',
  },
  {
    kind: "scalar",
    id: "pensionsavgift.fodda_senast_utan_avgift",
    value: "1937",
    unit: "years",
    appliesTo: YEAR,
    source: APL,
    notes:
      "A birth year, not a number of years. The law's transitional provisions keep older rules " +
      'for those "som är födda år 1937 eller tidigare"; Skatteverket (SKV 433 for 2026): "Allmän ' +
      'pensionsavgift ska inte betalas av personer som är födda 1937 eller tidigare."',
  },
  {
    kind: "scalar",
    id: "public_service.alder",
    value: "18",
    unit: "years",
    appliesTo: YEAR,
    source: PS,
    notes: '5 kap. 3 §: payable by those who "vid beskattningsårets ingång har fyllt 18 år".',
  },
  {
    kind: "scalar",
    id: "public_service.procent",
    value: "1",
    unit: "percent",
    appliesTo: YEAR,
    source: PS,
    notes: '5 kap. 5 §: "Public service-avgiften är 1 procent av avgiftsunderlaget enligt 4 §."',
  },
  {
    kind: "scalar",
    id: "public_service.tak_inkomstbasbelopp",
    value: "1.42",
    unit: "multiplier",
    appliesTo: YEAR,
    source: PS,
    notes:
      '5 kap. 4 §: "Underlaget ska uppgå till högst 1,42 gånger det inkomstbasbelopp ... som ' +
      'gäller för beskattningsåret."',
  },
  {
    kind: "table",
    id: "begravningsavgift.procent",
    values: { ovriga: "0.293", stockholm: "0.08", tranas: "0.285" },
    unit: "percent",
    appliesTo: YEAR,
    source: SKATTESATSER,
    notes:
      'Column "begravnings-avgift" for 2027: 0.293 for parishes outside Stockholm and Tranås ' +
      "(checked: Lund), 0.08 for Stockholm, 0.285 for Tranås. Kammarkollegiet's decision of " +
      '2026-11-26 gives the uniform rate as "29,3 öre per hundralapp".',
  },
];
