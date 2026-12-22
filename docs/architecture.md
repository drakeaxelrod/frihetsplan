# Architecture

## Layout

```
packages/
  rules/        Swedish rules engine: versioned data + pure functions
    data/       One folder per income year (2026/, 2027/ ...), each figure with its source
    src/        Money, figures, traces, and the tax, pension and account logic
    test/       Worked examples from official sources, data validation, regression suite
  sim/          Projections: deterministic paths, historical sequences, Monte Carlo
    src/
    test/
apps/
  web/          Next.js app, exported as static files: inputs, results, explanations (Swedish UI)
  mcp/          Later (ADR 0007): MCP server for subscribers, a thin layer over the packages
tools/          Import and check scripts that talk to official APIs (ADR 0006). I/O lives here
docs/           This folder
private/        Git-ignored. Real personal figures for manual checks; never committed
```

Packages are named `@frihetsplan/rules` and `@frihetsplan/sim` and depend on each other with
`workspace:*`. They export TypeScript source directly (no build step); Vitest, `tsc` and later
Next.js (`transpilePackages`) consume the source. Add a build step only if something needs
compiled output.

## Boundaries

- `rules` knows nothing about users, time passing or the web. Input: a situation and a year.
  Output: amounts and an explanation trace. It must run in Node, in the browser and in tests
  without change.
- `sim` projects a household of one or two people (`hushall.ts`; a single person's plan in
  `projektion.ts` is a household of one). Each person is taxed on their own income and
  accounts; the household shares its spending.
- `sim` composes `rules` over many years and many return paths. Still pure and deterministic
  given a seed.
- `web` holds no financial logic. If a calculation appears in a component, move it down.

The reason for the split: the rules engine is the asset. It has to be testable against official
examples in isolation, reusable for emails and PDFs, and replaceable year by year without
touching the UI.

## Explanation traces

Every engine calculation that a caller would show to a user returns `{ result, trace }`
(small building blocks may return a bare value that their caller traces). A trace is a list of steps; each step
names the figure ids it used, the income year, its inputs and its output (types in
`packages/rules/src/trace.ts`). Steps nest, so a yearly projection can contain the tax
calculation for that year. The UI renders traces as the "Visa uträkningen" view. A result
without a trace is a bug.

Trace labels are English identifiers. The Swedish wording a user reads lives in `apps/web`,
keyed by figure id and step kind, so the engine stays free of UI copy.

## Where calculation runs

In the browser (ADR 0004). A user's finances are not sent to a server to compute a plan.
Server-side work is limited to accounts, billing, saved plans (if the user opts in) and the
"still on track" check for those saved plans. Heavy simulation runs in a Web Worker. Decide
storage and encryption in an ADR before building accounts.

## Money

Integer öre for amounts, exact decimal rates, explicit rounding (ADR 0003). Code in
`packages/rules/src/money.ts`.

## Data flow for one question

1. User enters or imports their figures (salary, balances, pension pots, spending).
2. `web` validates and builds a `Situation`.
3. `sim` projects year by year, calling `rules` for tax and pension amounts each year.
4. Result plus traces go back to `web`, which shows ranges, the bridge chart and the working.

## Not decided yet (write an ADR when you decide)

- Persistence, auth and payments.
- Whether saved plans are stored encrypted client-side.
- (Settled: minPension has no export or API, so pension figures are typed in. See
  `data-sources.md`.)

## Saved plans (ADR 0023)

There are no accounts and no backend. A visitor's saved plans and check-ins are kept in the
browser's localStorage under one key, as one JSON value with a version. `apps/web/lib/lagring.ts`
has the pure functions that change that value, the reader that validates whatever comes out of
storage or out of a file the visitor chose, and a thin layer that reads and writes the storage.
The page "Mina planer" takes everything out as a file and puts it back. A plan can also be
handed over in a link (`apps/web/lib/dela.ts`); a link and a file are both input from a
stranger and go through the same strict reading.

Accounts on Supabase, sign-in by email, payment through Stripe and reminders by email were
built and then taken out on 2026-12-22 (ADR 0013, 0014, 0017 and 0018 describe them; ADR 0022
and 0023 say why they went). The code is in the history of the private archive, not here.
