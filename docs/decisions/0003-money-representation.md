# 0003: Money as integer öre, rates as exact decimals, explicit rounding

- Status: accepted
- Date: 2026-12-14

## Context
AGENTS.md forbids floats for money in engine code. Tax rules multiply amounts by rates printed
with several decimals and then round in specific, legally defined ways. A float error that
lands on a rounding boundary changes the result by a krona and makes a worked-example test
fail for the wrong reason. Simulations call the tax engine many times (paths x years x
calculations), so the representation must also be fast enough to run in a browser.

## Decision
- Amounts are `Ore`: a JavaScript `number` holding a safe integer count of öre, branded in
  TypeScript so a plain number is not accepted by accident. Every constructor checks
  `Number.isSafeInteger`; overflow throws instead of losing precision.
- Rates and multipliers are `Rate`: an exact decimal (a `bigint` numerator over a power of
  ten), parsed from the decimal string in the rules data. `rateFromPercent("12.5")` and
  `rateFromDecimal("0.125")` give the same rate.
- Every operation that can produce a fraction of an öre (`applyRate`, `roundToUnit`) takes an
  explicit rounding mode: `floor`, `ceil`, `truncate`, `halfAwayFromZero` or `halfEven`. No
  default. Which mode a rule uses comes from the law or the authority's worked examples, never
  from convenience. (Amended 2026-12-14: the mode is written in the code next to the rule, with
  the source in a comment, the rounding named in the trace and an official example testing it.
  The first wording said the mode is "data"; the `Figure` shape holds numbers only, and a
  rounding direction is part of how a rule is applied, like the order of its steps.)
- Where no official source shows how something is rounded, the code says so in a comment, a
  test pins the behaviour, and the question is listed under "Unverified" for the year.
- Rules data stores every value as a decimal string exactly as the source prints it, never as
  a number literal. ESLint rejects decimal number literals in engine code.
- In `packages/sim`, market returns are random growth factors and may be floats. Balances are
  converted back to `Ore` with an explicit rounding mode at the end of each simulated year,
  before any rules function sees them.

Code: `packages/rules/src/money.ts`, tests in `packages/rules/test/money.test.ts`.

## Alternatives considered
- A decimal library (decimal.js, big.js) for every amount: exact and familiar, but a dependency
  in the core asset, an object allocation per operation, and slower in Monte Carlo runs.
- `bigint` for amounts too: exact without a safe-integer limit, but awkward to use, not
  JSON-serialisable, and the limit is not a real constraint: the safe integer range in öre is
  about 90 000 billion kronor.
- Whole kronor instead of öre: most Swedish tax steps end in whole kronor, but some
  intermediate values and user inputs have öre. Öre costs nothing and avoids a second unit.

## Consequences
- Amounts are cheap plain numbers; only rate multiplication uses `bigint`, inside one helper.
- Every rounding step is visible in the code and can be named in the trace.
- Code must call helpers instead of `*` and `/` on amounts. ESLint does not stop `*` or `/` on
  `Ore` values; review (and the `calc-reviewer` subagent) has to.
- Revisit if a rule needs division by a non-power-of-ten rate (for example annuity divisors);
  that would add a general rational type alongside `Rate`, not replace it.
