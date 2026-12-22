/**
 * Reading and showing amounts in the Swedish way. Amounts are integer öre throughout
 * (ADR 0003); nothing here does arithmetic on money beyond converting typed text.
 */
import { ore, type Ore } from "@frihetsplan/rules";

const MAX_KRONOR = 100_000_000_000;

/**
 * Read an amount in whole kronor as a user types it: "450 000", "450000", "450 000 kr".
 * Returns undefined for anything else (empty, negative, decimals, too large).
 */
export function parseKronor(text: string): Ore | undefined {
  const cleaned = text.replace(/[\s\u00a0\u202f]/g, "").replace(/kr$/i, "");
  if (!/^\d{1,12}$/.test(cleaned)) return undefined;
  const kronor = Number(cleaned);
  if (kronor > MAX_KRONOR) return undefined;
  return ore(kronor * 100);
}

/** "12 345 kr", or with öre when there are any: "967,50 kr". */
export function formatKr(amount: number): string {
  const whole = amount % 100 === 0;
  return new Intl.NumberFormat("sv-SE", {
    style: "currency",
    currency: "SEK",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(amount / 100);
}

/** An amount shown in whole kronor, with any öre dropped: for projected balances. */
export function formatWholeKr(amount: number): string {
  return formatKr(amount - (amount % 100));
}

/** A rate written as a decimal string ("0.3084") as Swedish percent: "30,84 %". */
export function formatRate(decimal: string): string {
  const negative = decimal.startsWith("-");
  const [whole = "0", frac = ""] = decimal.replace("-", "").split(".");
  const digits = (whole + frac.padEnd(2, "0")).replace(/^0+(?=\d)/, "");
  const cut = digits.length - Math.max(frac.length - 2, 0);
  const intPart = digits.slice(0, cut) || "0";
  const decPart = digits.slice(cut).replace(/0+$/, "");
  return `${negative ? "−" : ""}${intPart}${decPart ? `,${decPart}` : ""} %`;
}

/** A figure's value as printed in its source, with a Swedish decimal comma. */
export function formatDecimal(value: string): string {
  const [whole = "", frac] = value.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  return frac === undefined ? grouped : `${grouped},${frac}`;
}

const LOWERCASE_WORDS = new Set(["församling", "pastorat", "och", "i"]);

/** "UPPLANDS-BRO" to "Upplands-Bro"; "ADOLF FREDRIKS FÖRSAMLING" to "Adolf Fredriks församling". */
export function titleCase(name: string): string {
  return name
    .toLocaleLowerCase("sv")
    .split(" ")
    .map((word, index) =>
      index > 0 && LOWERCASE_WORDS.has(word)
        ? word
        : word
            .split("-")
            .map((part) => part.charAt(0).toLocaleUpperCase("sv") + part.slice(1))
            .join("-"),
    )
    .join(" ");
}

/** "2026-12-14" to "14 december 2026". */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (y === undefined || m === undefined || d === undefined) return iso;
  return new Intl.DateTimeFormat("sv-SE", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}
