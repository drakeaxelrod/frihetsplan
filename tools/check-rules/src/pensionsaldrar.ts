/**
 * Read the pension ages per birth year out of Pensionsmyndigheten's page "Riktålder för allmän
 * pension", so the checker can compare them with packages/rules/data/pensionsaldrar.ts. The
 * page has no API; this reads its text blocks "Född <år>".
 */
export interface PageKohort {
  readonly fran: number;
  readonly till: number;
  readonly riktalder: number;
  readonly tidigastUttag: number;
}

function text(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&ndash;|&#8211;/g, "–")
    .replace(/\s+/g, " ");
}

/** Pure: page HTML in, one row per "Född ..." block out. Throws if a block cannot be read. */
export function parsePensionsaldrar(html: string): PageKohort[] {
  const blocks = text(html)
    .split(/(?=Född (?:19|20)\d\d\b)/)
    .filter((b) => /^Född (?:19|20)\d\d\b/.test(b));
  const out: PageKohort[] = [];
  for (const block of blocks) {
    if (!block.includes("riktålder")) continue;
    const years = [
      ...(/^Född ([\d ,–och-]+?)(?= [A-ZÅÄÖ])/.exec(block)?.[1] ?? "").matchAll(/\d{4}/g),
    ].map((m) => Number(m[0]));
    const riktalder = /riktålder[^:]*: (\d{2}) år/.exec(block)?.[1];
    const uttag = /inkomstpension och premiepension från[^\d]*(\d{2}) år/.exec(block)?.[1];
    const fran = years[0];
    if (fran === undefined || riktalder === undefined || uttag === undefined) {
      throw new Error(`Pensionsåldrar: could not read the block "${block.slice(0, 40)}"`);
    }
    out.push({
      fran,
      till: years.at(-1) ?? fran,
      riktalder: Number(riktalder),
      tidigastUttag: Number(uttag),
    });
  }
  if (out.length === 0) throw new Error("Pensionsåldrar: no blocks found on the page");
  return out;
}

/** Differences between the stored table and the page, as readable lines. */
export function diffPensionsaldrar(
  stored: readonly PageKohort[],
  page: readonly PageKohort[],
): string[] {
  const show = (k: PageKohort) =>
    `${String(k.fran)}-${String(k.till)}: riktålder ${String(k.riktalder)}, tidigast ${String(k.tidigastUttag)}`;
  const a = stored.map(show);
  const b = page.map(show);
  return [
    ...a.filter((line) => !b.includes(line)).map((line) => `stored but not on the page: ${line}`),
    ...b.filter((line) => !a.includes(line)).map((line) => `on the page but not stored: ${line}`),
  ];
}
