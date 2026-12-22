/**
 * Prints, for a set of invented households, the figures a person would check by eye: income
 * after tax while working and as a pensioner, and how the plan goes with three returns.
 * Run with `pnpm --filter @frihetsplan/check-rules personor`.
 */
import { projiceraHushall, tidigasteSlutaJobbaAr } from "@frihetsplan/sim";
import { bygg, HUSHALL } from "../../../packages/sim/test/fixtures/personor";

const AR = 2027;
const k = (ore: number) => Math.round(ore / 100 / 12).toLocaleString("sv-SE");

for (const h of HUSHALL) {
  const runs = ["1.5", "3.5", "5.5"].map((r) => {
    const hushall = bygg(h, AR, r);
    const res = projiceraHushall(hushall).result;
    const senast = Math.min(
      hushall.tillAr,
      Math.max(...hushall.personer.map((p) => p.fodelsear + 75)),
    );
    const tidigast = senast < AR ? null : tidigasteSlutaJobbaAr(hushall, AR, senast);
    return { res, tidigast, hushall };
  });
  const mid = runs[1];
  if (!mid) continue;
  const first = mid.res.ar[0];
  const last = mid.res.ar.at(-1);
  const netNow = first?.personer
    .map((p) => `${k(p.inkomstEfterSkatt)}${p.arbetar ? "" : "p"}`)
    .join("+");
  const netEnd = last?.personer.map((p) => k(p.inkomstEfterSkatt)).join("+");
  const yngst = Math.max(...mid.hushall.personer.map((p) => p.fodelsear));
  console.log(
    [
      h.namn.padEnd(40),
      `netto nu ${netNow ?? ""}`.padEnd(26),
      `netto pension ${netEnd ?? ""}`.padEnd(28),
      `utg ${h.utgifter.toLocaleString("sv-SE")}`.padEnd(12),
      `plan: ${runs.map((r) => (r.res.haller ? "ok" : String((r.res.forstaUnderskottAr ?? 0) - yngst))).join("/")}`.padEnd(
        18,
      ),
      `tidigast: ${runs.map((r) => (r.tidigast === null ? "-" : String(r.tidigast - yngst))).join("/")}`.padEnd(
        20,
      ),
      `kvar ${String(Math.round(((last?.tillgangarVidAretsSlut ?? 0) / 100_000_000) * 10) / 10)} mnkr`,
    ].join(" | "),
  );
}
