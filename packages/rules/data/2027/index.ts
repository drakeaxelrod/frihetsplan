import type { Figure } from "../../src/figure";
import { lonevaxling2027 } from "./lonevaxling";
import { skattesatser2027 } from "./skattesatser";
import { inkomstskatt2027 } from "./inkomstskatt";

const YEAR = { from: "2027-01-01", to: "2027-12-31" } as const;
const READ = "2026-12-14";

const SKV_ISK = {
  title: "Investeringssparkonto (ISK), Skatteverket",
  url: "https://www.skatteverket.se/privat/skatter/vardepapper/investeringssparkontoisk.4.5fc8c94513259a4ba1d800037851.html",
  readOn: READ,
} as const;

const REG_PBB = {
  title: "Prisbasbelopp för 2027 fastställt, Regeringen (pressmeddelande 2026-09-24)",
  url: "https://www.regeringen.se/pressmeddelanden/2026/09/prisbasbeloppfor-2027-faststallt/",
  readOn: READ,
} as const;

const IL = {
  title: "Inkomstskattelag (1999:1229), t.o.m. SFS 2026:2136, Sveriges riksdag",
  url: "https://data.riksdagen.se/dokument/sfs-1999-1229.text",
  readOn: READ,
} as const;

const SKV_KF = {
  title: "Utländsk kapitalförsäkring, Skatteverket",
  url: "https://www.skatteverket.se/privat/skatter/forsakringar/utlandskakapitalforsakringarochpensionsforsakringar/utlandskkapitalforsakring.4.3684199413c956649b57c4b.html",
  readOn: READ,
} as const;

/** Figures for income year 2027. See README.md in this folder for what is still missing. */
export const figures2027: readonly Figure[] = [
  ...skattesatser2027,
  ...lonevaxling2027,
  ...inkomstskatt2027,
  {
    kind: "scalar",
    id: "basbelopp.prisbasbelopp",
    value: "59600",
    unit: "SEK",
    appliesTo: YEAR,
    source: REG_PBB,
    notes:
      'Quote: "Regeringen har fastställt prisbasbeloppet till 59 600 kronor för år 2027." ' +
      "SCB's calculation (statistiknyhet 2026-07-15) gives the same amount: bastal 36 396 x " +
      "jämförelsetal 1,6387, rounded to the nearest hundred kronor.",
  },
  {
    kind: "scalar",
    id: "basbelopp.forhojt_prisbasbelopp",
    value: "60900",
    unit: "SEK",
    appliesTo: YEAR,
    source: REG_PBB,
    notes:
      'Quote: "Regeringen har också fastställt det förhöjda prisbasbeloppet till 60 900 kronor ' +
      'för år 2027." SCB: same method as prisbasbeloppet with bastal 37 144.',
  },
  {
    kind: "scalar",
    id: "basbelopp.inkomstbasbelopp",
    value: "86600",
    unit: "SEK",
    appliesTo: YEAR,
    source: {
      title: "Inkomstbasbelopp och inkomstindex för år 2027 fastställt, Regeringen (2026-11-12)",
      url: "https://arkiv.regeringen.se/artiklar/2026/11/inkomstbasbelopp-och-inkomstindex-for-ar-2027-faststallt/",
      readOn: READ,
    },
    notes: 'Quote: "Inkomstbasbeloppet för år 2027 har fastställts till 86 600 kronor."',
  },
  {
    kind: "scalar",
    id: "statslaneranta.november_aret_fore",
    value: "2.88",
    unit: "percent",
    appliesTo: YEAR,
    source: {
      title: "Statslåneräntan: historiska värden (CSV), Riksgälden",
      url: "https://www.riksgalden.se/globalassets/dokument_sve/statslaneranta/statslanerantor.csv",
      readOn: READ,
    },
    notes:
      "Measured at the end of November 2026, used for ISK and KF taxation in income year 2027. " +
      'CSV row "2026-11-27;2,88;2,77" (the last weekly rate on or before 30 November). ' +
      'Riksgälden, "Så används statslåneräntan": "statslåneräntan per den 30 november 2026", ' +
      '2,88 %. Skatteverket: "Den 30 november 2026 var statslåneräntan 2,88 procent."',
  },
  {
    kind: "scalar",
    id: "isk.schablonintakt.tillagg",
    value: "1",
    unit: "percent",
    appliesTo: YEAR,
    source: SKV_ISK,
    notes:
      'Percentage points added to statslåneräntan. Quote: "Procentsatsen är statslåneräntan den ' +
      '30 november året före inkomståret plus en (1) procentenhet men lägst 1,25 procent." ' +
      "Law: inkomstskattelagen 42 kap. 36 §. Skatteverket states the result for 2027 directly: " +
      '"schablonintäkten för inkomståret 2027 blir 3,88 procent av kapitalunderlaget".',
  },
  {
    kind: "scalar",
    id: "isk.schablonintakt.golv",
    value: "1.25",
    unit: "percent",
    appliesTo: YEAR,
    source: SKV_ISK,
    notes:
      "Lowest schablonintäkt rate. Same quote as isk.schablonintakt.tillagg. Law, 42 kap. 36 §: " +
      '"Schablonintäkten ska dock beräknas till lägst 1,25 procent av kapitalunderlaget."',
  },
  {
    kind: "scalar",
    id: "isk.skattefri_grundniva",
    value: "300000",
    unit: "SEK",
    appliesTo: YEAR,
    source: SKV_ISK,
    notes:
      "Per person, across ISK, kapitalförsäkring and PEPP together. Given as a deduction in " +
      "kapital, at most this amount times the schablonintäkt rate (42 kap. 48 §). Quote: " +
      '"Från och med inkomstår 2026 är den skattefria grundnivån 300 000 kronor för ditt ' +
      'sammanlagda sparande"; for 2027: "den skattefria grundnivån på 300 000 kronor".',
  },
  {
    kind: "scalar",
    id: "kapital.skattesats",
    value: "30",
    unit: "percent",
    appliesTo: YEAR,
    source: SKV_ISK,
    notes:
      'Quote: "Skatten på kapitalinkomster är 30 procent." Law, inkomstskattelagen 65 kap. 7 §: ' +
      '"30 procent av överskottet i inkomstslaget kapital". The rate applies to net capital income.',
  },
  {
    kind: "scalar",
    id: "kf.skatteunderlag.tillagg",
    value: "1",
    unit: "percent",
    appliesTo: YEAR,
    source: SKV_KF,
    notes:
      "Percentage points added to statslåneräntan at the end of November the year before. " +
      "Skatteverket's example: \"multipliceras med statslåneräntan den 30 november 2024 plus 1 " +
      'procentenhet". Law: lag (1990:661) om avkastningsskatt på pensionsmedel 3 d §. The rule ' +
      "has no end date; the page's example is for income year 2025.",
  },
  {
    kind: "scalar",
    id: "kf.skatteunderlag.golv",
    value: "1.25",
    unit: "percent",
    appliesTo: YEAR,
    source: SKV_KF,
    notes:
      'Lowest rate. Quote: "Det finns dock en gräns på 1,25 procent som man måste ta hänsyn till."',
  },
  {
    kind: "scalar",
    id: "kf.avkastningsskatt.skattesats",
    value: "30",
    unit: "percent",
    appliesTo: YEAR,
    source: SKV_KF,
    notes:
      'Quote: "Du betalar 30 procent i avkastningsskatt på skatteunderlaget." Law, lag (1990:661) ' +
      '9 §: "Skatten uppgår till 30 procent av skatteunderlaget enligt 3 d § andra-fjärde styckena."',
  },
  {
    kind: "scalar",
    id: "af.schablonmetoden.procent",
    value: "20",
    unit: "percent",
    appliesTo: YEAR,
    source: IL,
    notes:
      '48 kap. 15 §: "För marknadsnoterade delägarrätter får omkostnadsbeloppet bestämmas till ' +
      '20 procent av ersättningen vid avyttringen sedan utgifter i samband med denna dragits av."' +
      " Skatteverket had not published a 2027 page on the read date; the law text has no amendment for 2027.",
  },
  {
    kind: "scalar",
    id: "fond.schablonintakt.procent",
    value: "0.4",
    unit: "percent",
    appliesTo: YEAR,
    source: IL,
    notes:
      '42 kap. 43 §: "Intäkten ska beräknas till 0,4 procent av kapitalunderlaget enligt 44 §." ' +
      '44 §: "Kapitalunderlaget utgörs av värdet vid ingången av kalenderåret på de andelar i en ' +
      'värdepappersfond eller en specialfond som vid denna tidpunkt ägs av den skattskyldige."' +
      " Skatteverket had not published a 2027 page on the read date; the law text has no amendment for 2027.",
  },
  {
    kind: "scalar",
    id: "tjanstepension.tidigaste_alder",
    value: "55",
    unit: "years",
    appliesTo: YEAR,
    source: IL,
    notes:
      '58 kap. 10 §: "Ålderspension får inte börja betalas ut innan den försäkrade fyller 55 år." ' +
      "Exceptions for sjukersättning and for special reasons with Skatteverket's consent are not " +
      "modelled.",
  },
  {
    kind: "scalar",
    id: "tjanstepension.kortaste_utbetalningstid",
    value: "5",
    unit: "years",
    appliesTo: YEAR,
    source: IL,
    notes: '58 kap. 11 §: "Ålderspension får inte betalas ut under kortare tid än fem år."',
  },
  {
    kind: "scalar",
    id: "tjanstepension.kortaste_utbetalningstid_till_slutalder",
    value: "3",
    unit: "years",
    appliesTo: YEAR,
    source: IL,
    notes:
      '58 kap. 11 §: "Om utbetalningarna ska upphöra när den försäkrade fyller 65 år, får ' +
      'pensionen dock inte betalas ut under kortare tid än tre år."',
  },
  {
    kind: "scalar",
    id: "tjanstepension.slutalder_for_kortare_tid",
    value: "65",
    unit: "years",
    appliesTo: YEAR,
    source: IL,
    notes:
      "The age in the same sentence of 58 kap. 11 §: payments that end when the insured turns 65.",
  },
  {
    kind: "scalar",
    id: "kapital.underskott.skattereduktion_for_grundnivaavdrag_procent",
    value: "30",
    unit: "percent",
    appliesTo: YEAR,
    source: IL,
    notes:
      '67 kap. 10 § andra stycket: "Om den skattskyldige har gjort avdrag för innehav av ' +
      "kapitalförsäkring eller avtal om sparande i en PEPP-produkt enligt 42 kap. 45 § eller " +
      "investeraravdrag enligt 43 kap. ska skatten minskas med 30 procent av den del av " +
      'underskottet som motsvarar avdragsbeloppet." The general rule in the first paragraph (30 ' +
      "percent up to a limit, a lower rate above it) is not entered; the engine has no other " +
      "source of a deficit in kapital.",
  },
  {
    kind: "scalar",
    id: "af.forlust.avdrag_procent",
    value: "70",
    unit: "percent",
    appliesTo: YEAR,
    source: IL,
    notes:
      '48 kap. 20 a §: "Till den del en kapitalförlust på marknadsnoterade delägarrätter inte kan ' +
      'dras av enligt 20 §, ska 70 procent dras av." 20 §: such losses "ska dras av i sin helhet" ' +
      "against gains on listed shares and funds first.",
  },
  {
    kind: "table",
    id: "kapital.underskott.skattereduktion_procent",
    values: { upp_till_grans: "30", over_grans: "21" },
    unit: "percent",
    appliesTo: YEAR,
    source: IL,
    notes:
      '67 kap. 10 § första stycket: "ska skatten minskas med 30 procent av den del av underskottet ' +
      'som inte överstiger 100 000 kronor och med 21 procent av det återstående underskottet".',
  },
  {
    kind: "scalar",
    id: "kapital.underskott.grans",
    value: "100000",
    unit: "SEK",
    appliesTo: YEAR,
    source: IL,
    notes:
      "67 kap. 10 § första stycket, same sentence as kapital.underskott.skattereduktion_procent.",
  },
];
