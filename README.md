<p align="center">
  <img src="apps/web/app/icon.svg" alt="" width="96" height="96">
</p>

<h1 align="center">Frihetsplan</h1>

<p align="center">
  A free retirement and financial-independence planner for Sweden.<br>
  <a href="https://frihetsplan.pages.dev"><strong>frihetsplan.pages.dev</strong></a>
</p>

<p align="center">
  <a href="https://github.com/drakeaxelrod/frihetsplan/actions/workflows/ci.yml"><img src="https://github.com/drakeaxelrod/frihetsplan/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-0a4a33" alt="Licence: MIT"></a>
  <a href="https://frihetsplan.pages.dev"><img src="https://img.shields.io/badge/site-frihetsplan.pages.dev-0a4a33" alt="Site: frihetsplan.pages.dev"></a>
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6" alt="TypeScript, strict mode">
  <img src="https://img.shields.io/badge/accounts-none-0a4a33" alt="No accounts">
  <img src="https://img.shields.io/badge/tracking-none-0a4a33" alt="No tracking">
  <a href="https://ko-fi.com/drakeaxelrod"><img src="https://img.shields.io/badge/Ko--fi-support-ff5e5b?logo=kofi&logoColor=white" alt="Support on Ko-fi"></a>
</p>

<p align="center">
  <a href="https://frihetsplan.pages.dev"><img src="docs/assets/frihetsplan.png" alt="The front page of the site: an example household with sliders for wage, saving, age to stop and spending, and a chart of where the money comes from each year" width="820"></a>
</p>

Frihetsplan answers the questions a generic FIRE calculator gets wrong in Sweden: when a
person can stop working, how their own savings bridge the years until each pension can start,
in what order to draw things down, and what it costs in tax. The site is in Swedish. It gives
information and calculations, not financial advice.

## What it does

- **The whole plan** for one or two people: wage, saving, ISK, kapitalförsäkring and ordinary
  accounts, allmän pension, tjänstepension and private pensions, taxed year by year with the
  rules of the income year.
- **The earliest year to stop**, under three assumptions about return, shown as a range and
  never as a promise.
- **What it takes**: the saving needed to stop in a year of your choosing, the margin in
  today's saving, and what a larger purchase or a change in spending does to the year.
- **What the plan can take**: a fall in the markets, lower pensions, a longer life, and the
  plan run through every historical period of Swedish stock returns.
- **Withdrawals**: what is taken from which account each year, and what another order costs
  in tax.
- **Following the plan**: check-ins of what the accounts are worth, and how the earliest year
  has moved since.
- **Smaller calculators**: ISK tax, tax on wage and pension, salary sacrifice against ISK,
  working less, and when the pensions can start.

Every result opens to show its steps and the rules behind it, and every figure the
calculations use is listed with its source and the date it was read on
[frihetsplan.pages.dev/kallor](https://frihetsplan.pages.dev/kallor/).

## How it is built

- **No backend, no accounts, no tracking.** Everything is calculated in the browser. Plans a
  visitor saves stay in that browser's own storage and can be taken out as a file.
- **Every figure is sourced.** Tax rates, thresholds, base amounts and pension ages live in
  `packages/rules/data/<year>/`, each with the official source and the date it was read. A
  scheduled job compares them with the sources.
- **Money is never a float.** Amounts are integer öre, rates are exact decimals, and every
  rounding is explicit.
- **Tested against worked examples** from the official sources, against Skatteverket's own
  calculator for invented personas, and with an independent review of every calculation
  change.

## What is in here

| Path | What |
| --- | --- |
| `packages/rules` | The Swedish rules engine: income tax, ISK, kapitalförsäkring, ordinary accounts, pension ages and occupational pension rules. Pure functions, money as integer öre, and every figure with its official source and the date it was read |
| `packages/sim` | Projections built on the rules engine: a household year by year, runs through historical market years, part-time work, salary sacrifice |
| `apps/web` | The website: Next.js, exported as static files. Calculations run in the browser |
| `tools` | A scheduled checker of stored figures against official sources, and a layout check in a real browser |
| `docs` | Product, architecture, how rules are sourced and tested, decision records and research |

## Running it

Node 24 and pnpm (versions are pinned in `package.json`).

```
pnpm install
pnpm test                # Vitest in every package
pnpm typecheck
pnpm lint
pnpm --filter web dev    # the website on localhost
```

There is nothing else to set up: no database, no keys, no environment variables.

## Support

Frihetsplan is free and stays free. If it was useful and you want to help with the running
costs, there is a [Ko-fi page](https://ko-fi.com/drakeaxelrod). A contribution buys nothing extra.

## Notes

- Tax rules change every year. Figures live in `packages/rules/data/<year>/` and are never
  written from memory; see `docs/rules-engine.md`.
- Much of the code was written with an AI coding agent under the working rules in `AGENTS.md`,
  with independent review of every calculation change.
- Security reports: see `SECURITY.md`.
- Licence: MIT, see `LICENSE`. The calculations come with no warranty; check with
  Skatteverket, Pensionsmyndigheten or an adviser before a decision that is hard to undo.
