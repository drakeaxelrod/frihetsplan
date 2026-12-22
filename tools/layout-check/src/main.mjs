/**
 * Looks at the built site (`pnpm --filter web build`) in a real browser and reports layout
 * faults that tests of the code cannot see: a page wider than its window, and labels inside a
 * chart that sit on top of each other. Run with `pnpm --filter layout-check check`.
 *
 * It needs a Chromium on this machine (CHROMIUM, default /usr/bin/chromium); no browser is
 * downloaded. It checks geometry, not looks: it does not compare screenshots.
 */
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const OUT = fileURLToPath(new URL("../../../apps/web/out", import.meta.url));
if (!existsSync(join(OUT, "index.html"))) {
  throw new Error("Build the site first: pnpm --filter web build");
}
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
  ".json": "application/json",
};
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
  let file = join(OUT, path);
  if (!file.startsWith(OUT)) file = join(OUT, "404.html");
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!existsSync(file)) file = join(OUT, "404.html");
  res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${String(server.address().port)}`;

const WIDTHS = [320, 375, 390, 430, 768, 1024, 1366, 1440, 1920];
const THEMES = ["light", "dark"];
const PAGES = [
  "/",
  "/plan/",
  "/uppfoljning/",
  "/mina-planer/",
  "/om/",
  "/integritet/",
  "/isk-skatt/",
  "/ga-ner-i-arbetstid/",
  "/kontakt/",
  "/kallor/",
  "/ordlista/",
];

/** Invented plans that put the charts in their awkward states. */
const FIXTURES = [
  { namn: "pension the year after the wage stops", born: "1984", sluta: "68", pensionFran: "69" },
  { namn: "pension the year the wage stops", born: "1984", sluta: "69", pensionFran: "69" },
  { namn: "stops early, money runs out", born: "1984", sluta: "55", pensionFran: "69" },
  { namn: "stops late", born: "1964", sluta: "70", pensionFran: "66" },
];

/**
 * Pairs of text labels in a chart whose boxes overlap, labels of a scale of years that reach
 * outside it, and whether the page is too wide.
 */
const measure = () => {
  const over = document.documentElement.scrollWidth - window.innerWidth;
  const hits = [];
  for (const svg of document.querySelectorAll(".chart svg")) {
    const boxes = [...svg.querySelectorAll("text")]
      .map((t) => ({ t: t.textContent ?? "", b: t.getBoundingClientRect() }))
      .filter((x) => x.b.width > 0 && x.t.trim() !== "");
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        const [a, b] = [boxes[i].b, boxes[j].b];
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (w > 1 && h > 3) hits.push(`"${boxes[i].t}" on "${boxes[j].t}"`);
      }
    }
    const frame = svg.getBoundingClientRect();
    for (const x of boxes) {
      if (x.b.left < frame.left - 1 || x.b.right > frame.right + 1) hits.push(`"${x.t}" outside`);
    }
  }
  // The scale of years: its labels are placed outside the flow, so the scale has to leave room
  // for them. A label that reaches past the scale lies on top of whatever comes next.
  for (const scale of document.querySelectorAll(".scale")) {
    const frame = scale.getBoundingClientRect();
    if (frame.width === 0) continue;
    const track = scale.querySelector(".scale-track")?.getBoundingClientRect() ?? frame;
    for (const label of scale.querySelectorAll(".scale-point > span, .scale-mark > span")) {
      const b = label.getBoundingClientRect();
      const t = (label.textContent ?? "").trim();
      if (b.width === 0 || t === "") continue;
      if (b.bottom > track.bottom + 1 || b.top < frame.top - 1) {
        hits.push(`scale label "${t}" reaches outside the scale`);
      }
      if (b.left < -1 || b.right > window.innerWidth + 1) {
        hits.push(`scale label "${t}" outside the window`);
      }
    }
  }
  return { over, hits: [...new Set(hits)] };
};

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const faults = [];
let checks = 0;
const report = (where, m) => {
  checks += 1;
  if (m.over > 0) faults.push(`${where}: page is ${String(m.over)} px wider than the window`);
  for (const h of m.hits) faults.push(`${where}: ${h}`);
};

for (const theme of THEMES) {
  for (const width of WIDTHS) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    await context.addInitScript((t) => {
      localStorage.setItem("tema", t);
    }, theme);
    const page = await context.newPage();
    page.on("pageerror", (e) =>
      faults.push(`${theme} ${String(width)}: script error ${e.message}`),
    );
    for (const path of PAGES) {
      await page.goto(base + path, { waitUntil: "networkidle" });
      await page.waitForTimeout(400);
      report(`${theme} ${String(width)} ${path}`, await page.evaluate(measure));
    }
    // The example on the front page at both ends of its three sliders.
    for (const [alder, spar, utg] of [
      ["55", "0", "45000"],
      ["70", "30000", "15000"],
    ]) {
      await page.goto(`${base}/`, { waitUntil: "networkidle" });
      await page.locator("#ex-slutaVid").fill(alder);
      await page.locator("#ex-sparande").fill(spar);
      await page.locator("#ex-utgifter").fill(utg);
      await page.waitForTimeout(600);
      const m = await page.evaluate(measure);
      const stale = await page.locator(".example-result.stale").count();
      if (stale > 0) m.hits.push("example still marked as recalculating after it settled");
      const tracks = await page
        .locator(".sliders input")
        .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
      // Sliders that share a row have their tracks at the same height.
      const rader = [...new Set(tracks.map((t) => Math.round(t / 40)))].length;
      if (new Set(tracks).size > rader) m.hits.push("slider tracks not aligned within a row");
      report(`${theme} ${String(width)} / sliders ${alder}/${spar}/${utg}`, m);
    }
    // The dashboard's sections draw their charts when they are opened.
    await page.goto(`${base}/uppfoljning/`, { waitUntil: "networkidle" });
    for (const tab of await page.getByRole("tab").all()) {
      await tab.click();
      // A section is worked out when it is first opened: wait until nothing says "Räknar."
      await page.waitForTimeout(500);
      await page
        .waitForFunction(
          () =>
            ![...document.querySelectorAll(".empty, .answer")].some(
              (e) => e.offsetParent !== null && (e.textContent ?? "").includes("äknar"),
            ),
          undefined,
          { timeout: 10_000 },
        )
        .catch(() => undefined);
      await page.waitForTimeout(300);
      report(
        `${theme} ${String(width)} /uppfoljning/ ${await tab.innerText()}`,
        await page.evaluate(measure),
      );
    }
    if (theme === "light") {
      for (const f of FIXTURES) {
        await page.goto(`${base}/plan/`, { waitUntil: "networkidle" });
        await page.evaluate(() => {
          sessionStorage.clear();
        });
        await page.reload({ waitUntil: "networkidle" });
        await page.locator('input[id$="-born"]').first().fill(f.born);
        await page.locator('input[id$="-sluta"]').first().fill(f.sluta);
        await page.locator("#plan-kommun").selectOption({ index: 5 });
        await page.locator("#plan-utgifter").fill("23000");
        await page.locator('input[id$="-lon"]').first().fill("50000");
        await page.locator('input[id$="-spar"]').first().fill("9000");
        await page.locator('input[id$="-isk"]').first().fill("850000");
        await page.locator("#plan-pensioner > summary").click();
        await page.locator('input[id$="-fran"]').first().fill(f.pensionFran);
        await page.locator('input[id$="-belopp"]').first().fill("20000");
        await page.waitForTimeout(900);
        report(`${String(width)} /plan/ ${f.namn}`, await page.evaluate(measure));
      }
    }
    await context.close();
  }
}
await browser.close();
server.close();

for (const f of faults) console.log(`FAULT ${f}`);
console.log(`${String(checks)} views checked, ${String(faults.length)} faults`);
process.exit(faults.length > 0 ? 1 : 0);
