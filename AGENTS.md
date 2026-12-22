# Frihetsplan: instructions for coding agents

Frihetsplan is a retirement and financial-independence planner built specifically for Sweden.
It answers questions a generic FIRE calculator gets wrong here: when a person can stop working,
how their own savings bridge the gap until each pension can start, in what order to draw things
down, and what it costs in tax. Read `docs/product.md` before proposing features.

This file is the shared source of truth for every agent (Claude Code reads it through `CLAUDE.md`).

## Non-negotiables

1. **No figure from memory.** Tax rates, thresholds, base amounts, pension ages and interest rates
   change every year. Every number in `packages/rules/data/` must come from an official source
   fetched in this session, with the URL and the date you read it. If you cannot verify a number,
   leave it out and say so. See `docs/rules-engine.md`.
2. **Information, not advice.** The product calculates and explains. It never recommends a specific
   fund, insurer, bank or product, and never tells a user what they should do with their money.
   See `docs/compliance.md`. If a feature drifts toward advice, stop and raise it. Revenue comes
   from users, never from financial providers: no affiliate links, referral fees, ads or
   sponsored placements (ADR 0005). Since ADR 0022 nothing is sold at all: everything is free. A voluntary
   contribution is possible through one plain link to Ko-fi and buys nothing (ADR 0024).
3. **Show the working.** Every result a user sees must be traceable: which rule, which year, which
   inputs. No black-box numbers in the UI.
4. **Privacy by default.** No BankID, no bank or broker logins, no scraping of a user's accounts.
   Users type or import their own figures. Nothing they type leaves their browser: there are no
   accounts and no server of our own, and saved plans live in the browser's storage (ADR 0023).
5. **Ranges over point estimates.** Projections are shown as ranges with their assumptions, never
   as a promise.

## Languages

- Code, comments, commit messages, docs and tests: English.
- Everything a user reads (UI, emails, error messages): Swedish. Keep Swedish terms for Swedish
  concepts in code too (`isk`, `tjanstepension`, `riktalder`), spelled without å, ä, ö in
  identifiers. `docs/glossary.md` has the terms and their English meaning.
- Writing style, both languages: plain and direct. No em dashes. No filler or marketing tone.

## Stack

- TypeScript everywhere, strict mode. pnpm workspaces.
- `packages/rules`: the Swedish rules engine. Pure functions and versioned data, no I/O, no
  framework imports. This is the core asset; it must be usable without the website.
- `packages/sim`: projections and simulations built on the rules engine. Also pure.
- `apps/web`: Next.js (App Router), exported as static files. Thin: it collects inputs, calls
  the packages, shows results. Swedish wording for traces lives in `apps/web/lib/labels.ts`.
- Relative imports are written without a file extension (`from "./money"`), so the same source
  works in Vitest, tsx and the Next.js bundler.
- Tests: Vitest. The rules engine is developed test-first against worked examples from official
  sources (see `docs/rules-engine.md`).
- Money is never a float in engine code: amounts are integer öre (`Ore`), rates are exact
  decimals (`Rate`), and every rounding is explicit. See ADR 0003 and
  `packages/rules/src/money.ts`.
- Calculation runs in the browser; user finances do not go to a server (ADR 0004). Saved plans
  and check-ins are kept in localStorage through `apps/web/lib/lagring.ts` (ADR 0023).
- Node 24, pnpm (versions pinned in `package.json`). TypeScript is pinned to 6.0 until
  typescript-eslint supports 7.

## Commands

| Command | What |
| --- | --- |
| `pnpm install` | Install everything |
| `pnpm test` | Vitest in every package |
| `pnpm typecheck` | `tsc --noEmit` in every package |
| `pnpm lint` | ESLint and Prettier check |
| `pnpm format` | Prettier write |
| `pnpm --filter web dev` | Run the website locally |
| `pnpm --filter web build` | Build the website as static files in `apps/web/out` |
| `pnpm release:web` | Run the checks, then build and upload the website to Cloudflare Pages (ADR 0010) |
| `pnpm --filter rules test` | Tests for one package |
| `pnpm --filter check-rules check` | Compare stored figures with the official sources (needs network) |
| `pnpm --filter check-rules import-skattesatser <year>` | Import tax rates per kommun from Skatteverket's open data |
| `pnpm --filter check-rules jamfor-skatteverket` | Compare the engine with Skatteverket's calculator for invented personas |
| `pnpm --filter layout-check check` | Open the built site in Chromium at six widths and both themes; fails on a page wider than its window or on overlapping chart labels (ADR 0019) |

See `docs/architecture.md` for the layout and the reasons.

## Working agreements

- Pushing does not deploy. The site at frihetsplan.pages.dev (also frihetsplan.se until it lapses, ADR 0025) is updated only with
  `pnpm release:web`, at milestones or when Drake asks (ADR 0010). Do not deploy after every
  change.
- Small commits with a clear subject line, authored as Drake Axelrod with the address set in
  git. No co-author or tool attribution lines in commit messages.
- Before saying something works: run `pnpm test`, `pnpm typecheck` and `pnpm lint`.
- A change to a rule or a figure needs: the source URL, the date read, the year it applies to,
  and a test with a worked example. Use the `verify-figure` skill.
- A new tax year is added with the `add-rule-year` skill, never by editing an old year in place.
- Record a decision that is hard to reverse as an ADR in `docs/decisions/`.
- Keep `docs/` current in the same change that alters behaviour.
- Do not add analytics, trackers or third-party scripts without an ADR.
- Never commit secrets. `.env*` files stay out of git.
- Never commit a real person's financial figures. Test personas are invented; real figures for
  manual checks live in the git-ignored `private/` folder.

## Where things are

| Path | What |
| --- | --- |
| `docs/product.md` | What we are building, for whom, and what we are not building |
| `docs/architecture.md` | Layout, boundaries, data flow |
| `docs/rules-engine.md` | How Swedish rules are represented, sourced, versioned and tested |
| `docs/compliance.md` | Advice boundary, GDPR, disclaimers |
| `docs/glossary.md` | Swedish terms used in code and copy |
| `docs/roadmap.md` | Phases and what "done" means for each |
| `docs/decisions/` | Architecture decision records |
| `docs/rule-changes/` | What changed in the rules, per year |
| `docs/research/` | Dated market and pricing research |
| `docs/data-sources.md` | Official APIs and data files, and what has none |
| `docs/usability-test.md` | How to run the moderated usability test, and what has only been checked by machine |
| `packages/rules/` | Rules engine: `src/` code, `data/<year>/` figures, `test/` |
| `packages/sim/` | Projections built on the rules engine |
| `apps/web/` | The website: Next.js, static export, Swedish UI |
| `tools/check-rules/` | Scheduled checker against official APIs (ADR 0006) |
| `tools/layout-check/` | Looks at the built site in a browser for layout faults (ADR 0019) |
| `.claude/` | Claude Code settings, path rules, subagents and skills |
