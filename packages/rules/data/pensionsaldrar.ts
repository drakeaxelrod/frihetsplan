/**
 * Pension ages per birth year, as Pensionsmyndigheten publishes them. Unlike the yearly
 * figures, these are keyed by birth year, and most of them are forecasts that are redone every
 * year. The scheduled checker compares this table with the page.
 *
 * Source: Pensionsmyndigheten, "Riktålder för allmän pension", read 2026-12-15 (the page's
 * blocks "Född 1958" to "Född 2015 – 2017"). Decided ages rest on socialförsäkringsbalken 2 kap.
 * 10 a-10 c §§ and the yearly ordinances on riktålder (for 2032: förordning 2026:895).
 */
export const PENSIONSALDRAR_SOURCE = {
  title: "Riktålder för allmän pension, Pensionsmyndigheten",
  url: "https://www.pensionsmyndigheten.se/ga-i-pension/planera-din-pension/pensionsaldrar-och-riktalder",
  readOn: "2026-12-15",
} as const;

export interface PensionsalderKohort {
  /** First and last birth year the row covers, inclusive. */
  readonly fran: number;
  readonly till: number;
  /** Riktålder, which is also the age for garantipension. */
  readonly riktalder: number;
  /** False when the page gives it as a forecast ("enligt prognosen"). */
  readonly riktalderBeslutad: boolean;
  /** Lowest age to start inkomstpension and premiepension. */
  readonly tidigastUttag: number;
  readonly tidigastUttagBeslutad: boolean;
}

/**
 * Quotes behind the rows, from the page:
 * - "Om du är född 1960–1965 är din riktålder bestämd och kommer inte att ändras."
 * - "Om du är född 1966 eller senare så finns en prognos för vad din riktålder kan bli."
 * - Född 1966 and 1967, on the lowest age 64: "Den åldern är beslutad och är ingen prognos."
 * - Född 1968 och 1969: "Du kan enligt prognosen tidigast ta ut inkomstpension och premiepension
 *   från den månad du fyller 64 år."
 * - Född 1970 – 1981: "Din riktålder är: 68 år", under the heading for forecasts.
 */
export const PENSIONSALDRAR: readonly PensionsalderKohort[] = [
  { fran: 1958, till: 1958, riktalder: 66, riktalderBeslutad: true, tidigastUttag: 61, tidigastUttagBeslutad: true },
  { fran: 1959, till: 1959, riktalder: 66, riktalderBeslutad: true, tidigastUttag: 62, tidigastUttagBeslutad: true },
  { fran: 1960, till: 1960, riktalder: 67, riktalderBeslutad: true, tidigastUttag: 62, tidigastUttagBeslutad: true },
  { fran: 1961, till: 1961, riktalder: 67, riktalderBeslutad: true, tidigastUttag: 63, tidigastUttagBeslutad: true },
  { fran: 1962, till: 1962, riktalder: 67, riktalderBeslutad: true, tidigastUttag: 63, tidigastUttagBeslutad: true },
  { fran: 1963, till: 1963, riktalder: 67, riktalderBeslutad: true, tidigastUttag: 64, tidigastUttagBeslutad: true },
  { fran: 1964, till: 1964, riktalder: 67, riktalderBeslutad: true, tidigastUttag: 64, tidigastUttagBeslutad: true },
  { fran: 1965, till: 1965, riktalder: 67, riktalderBeslutad: true, tidigastUttag: 64, tidigastUttagBeslutad: true },
  { fran: 1966, till: 1966, riktalder: 67, riktalderBeslutad: false, tidigastUttag: 64, tidigastUttagBeslutad: true },
  { fran: 1967, till: 1967, riktalder: 68, riktalderBeslutad: false, tidigastUttag: 64, tidigastUttagBeslutad: true },
  { fran: 1968, till: 1969, riktalder: 68, riktalderBeslutad: false, tidigastUttag: 64, tidigastUttagBeslutad: false },
  { fran: 1970, till: 1981, riktalder: 68, riktalderBeslutad: false, tidigastUttag: 65, tidigastUttagBeslutad: false },
  { fran: 1982, till: 1984, riktalder: 69, riktalderBeslutad: false, tidigastUttag: 65, tidigastUttagBeslutad: false },
  { fran: 1985, till: 1997, riktalder: 69, riktalderBeslutad: false, tidigastUttag: 66, tidigastUttagBeslutad: false },
  { fran: 1998, till: 2000, riktalder: 70, riktalderBeslutad: false, tidigastUttag: 66, tidigastUttagBeslutad: false },
  { fran: 2001, till: 2014, riktalder: 70, riktalderBeslutad: false, tidigastUttag: 67, tidigastUttagBeslutad: false },
  { fran: 2015, till: 2017, riktalder: 71, riktalderBeslutad: false, tidigastUttag: 67, tidigastUttagBeslutad: false },
];
