// The color tokens in app/globals.css, checked against WCAG 2.2: text 4.5:1 (success criterion
// 1.4.3), borders of controls and meaningful graphics 3:1 (1.4.11). Both themes, every pair
// that is actually used. See docs/research/color-2026-12.md.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const css = readFileSync(fileURLToPath(new URL("../app/globals.css", import.meta.url)), "utf8");

function tokens(block: string): Record<string, string> {
  return Object.fromEntries(
    [...block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [
      m[1] ?? "",
      m[2] ?? "",
    ]),
  );
}
function blockAfter(marker: string): string {
  const start = css.indexOf(marker);
  if (start === -1) throw new Error(`No block ${marker}`);
  const end = css.indexOf("\n}", start);
  return css.slice(start, end);
}

const light = tokens(blockAfter(":root {"));
const darkChosen = tokens(blockAfter(':root[data-theme="dark"] {'));
const darkSystem = tokens(blockAfter(':root:not([data-theme="light"]) {'));
const dark = { ...light, ...darkChosen };

function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

/** [foreground, background, minimum ratio] */
const TEXT: [string, string, number][] = [
  ["ink", "bg", 4.5],
  ["ink", "surface", 4.5],
  ["ink", "surface-2", 4.5],
  ["ink", "bg-tint", 4.5],
  ["muted", "bg", 4.5],
  ["muted", "surface", 4.5],
  ["muted", "surface-2", 4.5],
  ["muted", "bg-tint", 4.5],
  ["accent", "bg", 4.5],
  ["accent", "surface", 4.5],
  ["accent", "surface-2", 4.5],
  ["accent-on-soft", "soft", 4.5],
  ["cta-ink", "cta", 4.5],
  ["flame-ink", "flame-soft", 4.5],
  ["error", "surface", 4.5],
  ["error", "error-soft", 4.5],
  ["ink", "error-soft", 4.5],
];
const GRAPHICS: [string, string, number][] = [
  ["line-strong", "surface", 3],
  ["line-strong", "bg", 3],
  ["flame", "surface", 3],
  ["bad", "surface", 3],
  ["s1", "surface", 3],
  ["s2", "surface", 3],
  ["s3", "surface", 3],
];

describe.each([
  ["light", light],
  ["dark", dark],
])("%s theme", (_name, theme) => {
  it.each([...TEXT, ...GRAPHICS])("%s on %s is at least %s:1", (fg, bg, min) => {
    const a = theme[fg];
    const b = theme[bg];
    if (a === undefined || b === undefined) throw new Error(`Missing token ${fg} or ${bg}`);
    expect(contrast(a, b)).toBeGreaterThanOrEqual(min);
  });
});

describe("the two dark blocks", () => {
  it("hold the same values", () => {
    expect(darkSystem).toEqual(darkChosen);
  });
});

describe("no stray colors", () => {
  it("outside the token blocks, the stylesheet names colors only through tokens", () => {
    const rules = css.slice(css.indexOf("*,\n*::before"));
    const stray = [...rules.matchAll(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi)]
      .map((m) => m[0])
      // Print styles are black on white on purpose.
      .filter((c) => !["#fff", "#000"].includes(c.toLowerCase()));
    expect(stray).toEqual([]);
  });
});
