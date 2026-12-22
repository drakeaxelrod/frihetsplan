# Frihetsplan

A free retirement and financial-independence planner for Sweden: https://frihetsplan.se

It answers the questions a generic FIRE calculator gets wrong here: when a person can stop
working, how their own savings bridge the years until each pension can start, in what order to
draw things down, and what it costs in tax. The site is in Swedish. It gives information and
calculations, not financial advice.

## What is in here

| Path | What |
| --- | --- |
| `packages/rules` | The Swedish rules engine: income tax, ISK, kapitalförsäkring, ordinary accounts, pension ages and occupational pension rules. Pure functions, money as integer öre, and every figure with its official source and the date it was read |
| `packages/sim` | Projections built on the rules engine: a household year by year, runs through historical market years, part-time work, salary sacrifice |
| `apps/web` | The website: Next.js, exported as static files. Calculations run in the browser |
| `tools` | A scheduled checker of stored figures against official sources, and a layout check in a real browser |
| `docs` | Product, architecture, how rules are sourced and tested, decision records and research |

Every result on the site can be opened to show its steps and the rules behind it, and every
figure the calculations use is listed with its source on https://frihetsplan.se/kallor/.

## Running it

Node 24 and pnpm (versions are pinned in `package.json`).

```
pnpm install
pnpm test                # Vitest in every package
pnpm typecheck
pnpm lint
pnpm --filter web dev    # the website on localhost
```

There is no backend and there are no accounts. Everything is calculated in the browser, and
plans a visitor saves stay in that browser's own storage (`apps/web/lib/lagring.ts`).

## Notes

- Tax rules change every year. Figures live in `packages/rules/data/<year>/` and are never
  written from memory; see `docs/rules-engine.md`.
- Much of the code was written with an AI coding agent under the working rules in `AGENTS.md`,
  with independent review of every calculation change.
- Security reports: see `SECURITY.md`.
- Licence: MIT, see `LICENSE`. The calculations come with no warranty; check with
  Skatteverket, Pensionsmyndigheten or an adviser before a decision that is hard to undo.
