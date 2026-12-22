import { lasPlan, type PlanData } from "./plan";

/**
 * A plan carried in the part of an address after the hash. That part is never sent to a
 * server, so a shared plan goes from one browser to another without passing ours. The link
 * holds every figure in the plan in a form anyone can decode: it is a way to hand a plan over,
 * not a way to keep it secret.
 */
export const DELAD = "delad";

/** Longer than any plan the form can make; anything above it is not ours. */
const MAX_LANGD = 20_000;

function tillBase64url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binart = "";
  for (const b of bytes) binart += String.fromCharCode(b);
  return btoa(binart).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function franBase64url(kod: string): string {
  const binart = atob(kod.replaceAll("-", "+").replaceAll("_", "/"));
  return new TextDecoder("utf-8", { fatal: true }).decode(
    Uint8Array.from(binart, (c) => c.charCodeAt(0)),
  );
}

/** The hash, with its `#`, that carries `plan`. */
export function planTillHash(plan: PlanData): string {
  return `#${DELAD}=${tillBase64url(JSON.stringify(plan))}`;
}

/** The plan in a hash made by `planTillHash`, or null when it holds none that can be read. */
export function planFranHash(hash: string): PlanData | null {
  const prefix = `#${DELAD}=`;
  if (!hash.startsWith(prefix) || hash.length > MAX_LANGD) return null;
  try {
    return lasPlan(JSON.parse(franBase64url(hash.slice(prefix.length))));
  } catch {
    return null;
  }
}
