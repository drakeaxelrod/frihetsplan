import type { LawSnapshot } from "./compare";

/**
 * Laws the engine cites, with the consolidation state that was read when the code was written
 * or last reviewed. When the checker reports an amendment: read what changed, fix the engine
 * if needed, then update `amendedThrough` here.
 */
export const LAWS: readonly LawSnapshot[] = [
  { sfs: "1999:1229", title: "Inkomstskattelag", amendedThrough: "t.o.m. SFS 2026:2136" },
  {
    sfs: "1994:1744",
    title: "Lag om allmän pensionsavgift",
    amendedThrough: "t.o.m. SFS 2025:381",
  },
  { sfs: "2025:986", title: "Lag om public service", amendedThrough: "t.o.m. 2025:1448" },
  { sfs: "2000:980", title: "Socialavgiftslag", amendedThrough: "t.o.m. SFS 2026:493" },
  {
    sfs: "1994:1920",
    title: "Lag om allmän löneavgift",
    amendedThrough: "t.o.m. SFS 2025:1360",
  },
  {
    sfs: "1991:687",
    title: "Lag om särskild löneskatt på pensionskostnader",
    amendedThrough: "t.o.m. SFS 2019:874",
  },
  { sfs: "2010:110", title: "Socialförsäkringsbalk", amendedThrough: "t.o.m. SFS 2026:1658" },
  {
    sfs: "1990:661",
    title: "Lag om avkastningsskatt på pensionsmedel",
    amendedThrough: "t.o.m. SFS 2023:761",
  },
];

/**
 * Income years whose data was entered before Skatteverket published its "Belopp och procent"
 * page for the year. When the page appears the checker says so: read it, compare every figure
 * and the open points in the year's README, then remove the year from this list.
 */
export const AWAITING_BELOPP_OCH_PROCENT: readonly number[] = [2027];
