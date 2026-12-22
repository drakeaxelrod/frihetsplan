/**
 * Default return assumptions for projections: real return per year, in percent. The user can
 * change all three (ADR 0009; docs/compliance.md asks for a neutral default that is explained
 * and sourced).
 *
 * The middle value is the real return behind the Swedish standard for pension forecasts, which
 * Pensionsmyndigheten, minPension and the pension companies use. "Standard för
 * pensionsprognoser", March 2022, read 2026-12-15: "Det bakomliggande antagandet är en real
 * kapitalavkastning på 3,5 procent, före avdrag för avkastningsskatt och avgifter." minPension
 * stated on 2026-04-16 that the standard had not been updated since.
 *
 * The standard gives one figure, not a range. The lower and higher values are our own choice of
 * two percentage points either way, to show how much the answer depends on the return. They are
 * not forecasts and have no source.
 */
export const RETURN_ASSUMPTIONS: readonly { label: string; percent: string }[] = [
  { label: "Försiktig", percent: "1,5" },
  { label: "Mellan", percent: "3,5" },
  { label: "Gynnsam", percent: "5,5" },
];

export const RETURN_SOURCE = {
  text:
    "Mellanvärdet är den avkastning efter inflation, före skatt och avgifter, som den svenska " +
    "standarden för pensionsprognoser bygger på. De två andra är två procentenheter lägre och " +
    "högre. Det är vårt val för att visa osäkerheten, inte en prognos.",
  title: "Standard för pensionsprognoser (Pensionsmyndigheten, mars 2022)",
  url: "https://www.pensionsmyndigheten.se/forsta-din-pension/om-pensionssystemet/tydligare-pensionsprognoser-med-pensionsstandard",
};

/**
 * The statslåneränta assumed for avkastningsskatt on pension capital in projections: the latest
 * yearly average Skatteverket has set. The tax follows a nominal rate that changes every year,
 * so this is an assumption the user can change.
 */
export const AVKASTNINGSSKATT_RANTA = {
  /** The income year whose figure this is. */
  year: 2026,
  id: "statslaneranta.genomsnitt_aret_fore",
} as const;
