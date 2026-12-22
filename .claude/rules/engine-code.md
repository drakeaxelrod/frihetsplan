---
paths:
  - "packages/rules/src/**"
  - "packages/sim/src/**"
---

# Engine code

- Pure functions only: no network, filesystem, dates from the system clock, or framework imports.
  The year and any date are inputs.
- No hard-coded rates, thresholds or ages. Read them from the year's data by id.
- Money is not a float. Amounts are `Ore`, rates are `Rate`, rounding goes through the helpers
  in `src/money.ts` with an explicit mode (ADR 0003). ESLint rejects decimal number literals.
- Every calculation a caller would show to a user returns `{ result, trace }`. The trace lists
  figure ids, year, inputs, intermediate values and each rounding. Small pure building blocks
  (one formula, one lookup) may return a bare value; the calculation that calls them puts
  their inputs and result in its trace.
- Write the worked-example test first, with a comment saying which official page it comes from.
- Name Swedish concepts with their Swedish term from `docs/glossary.md`, without å, ä, ö.
