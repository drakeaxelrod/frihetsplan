# 0009: Projections run in today's money with the latest rules held constant

- Status: accepted
- Date: 2026-12-15

## Context
A plan runs for decades, and verified rules exist only for published years
(`docs/rules-engine.md`, "Years beyond the latest data"). The projection has to say something
about tax in 2045 without inventing figures. People also find it hard to judge amounts in
future kronor.

Most Swedish tax thresholds follow prices: the grundavdrag and jobbskatteavdrag tables are
written in prisbasbelopp, and the skiktgräns is indexed by law. So "the same rules, with
amounts that keep their purchasing power" is close to how the system actually moves when
nothing is reformed.

## Decision
- Every amount in a projection is in today's money: the purchasing power of the first
  projected year. Wages, pensions, spending and balances are entered and shown that way.
- Every projected year is taxed with the rules of one verified income year, chosen by the
  caller (normally the latest). A person's age in the projected year is what counts for
  age-dependent rules, not their age in the rules year.
- The return on savings is a real return (after inflation) that the caller supplies. The
  engine has no default. The website's default must be explained and sourced.
- ISK tax in projected years uses the rules year's statslåneränta. That rate is nominal and
  changes yearly, so this is an assumption, shown as one.
- The result of every projected year says in its trace which rules year it used.
- Outcomes are shown as a range over several return assumptions, never one line (AGENTS.md,
  non-negotiable 5). Historical sequences and Monte Carlo come in Phase 4.

## Alternatives considered
- Nominal projections with an inflation assumption and indexed thresholds: closer to what a
  bank statement will show, but adds two more assumptions (inflation, indexation rules) and
  makes every number harder to judge. Can be added as a view later.
- Guessing future rule changes: not something the product should do.

## Consequences
- Simple to explain: "in today's money, with today's rules".
- Real wage growth, real changes in base amounts (inkomstbasbeloppet follows incomes, not
  prices) and future reforms are not captured. The first two can become optional assumptions.
- The skiktgräns is indexed by prices plus two percentage points, so holding it constant in
  real terms slightly overstates state income tax far in the future.
- A new rules year changes every projection. That is intended, and it is what the yearly
  "still on track" check is for.
- One-off amounts (`handelser`, added 2026-12-17) follow the same convention: after tax and in
  today's money, with no tax computed on the event itself. How they move through a year is in
  the header of `packages/sim/src/hushall.ts`. Two assumptions are worth knowing: money that
  comes in pays for what the household is missing that year before anyone's account is
  touched, and in a year when everyone works, a one-off cost that the saving and the accounts
  cannot cover is taken to be paid out of the wage (at most the income after tax less the
  saving), because spending in those years is not modelled. Beyond that it is a shortfall.
