# Rules engine

The engine encodes Swedish tax and pension rules. Its value is being correct and current, so
the process matters as much as the code.

## Sourcing policy

- Every figure has a source: an official page or document, the URL, the date it was read, and
  the year or period it applies to.
- Accepted sources, in order of preference:
  - Skatteverket (tax rules, tax tables, ISK and KF, worked examples), including its open
    data portal on skatteverket.entryscape.net.
  - Pensionsmyndigheten (state pension, inkomstbasbelopp, pension ages).
  - Riksgälden (statslåneränta).
  - SCB (prisbasbelopp publication, municipal tax rates, statistics).
  - Law and ordinance text on riksdagen.se, rkrattsbaser.gov.se (the Government Offices' legal
    database) and svenskforfattningssamling.se (the official publication of new ordinances),
    and government decisions on regeringen.se (for example the decision that sets a base
    amount).
  - Kammarkollegiet (begravningsavgift).
  - For occupational pensions: the collective agreement text or the scheme's administrator
    (for example Collectum for ITP, Fora for SAF-LO, SPV for PA16, Pensionsvalet for AKAP-KR).
  - Finansinspektionen for regulatory questions.
- Not accepted as a source: blogs, forums, bank or insurer marketing pages, news articles,
  model memory. They can point you to the official page; they are not the citation.
- A figure you could not verify is not added. Record it under "Unverified" in
  `packages/rules/data/<year>/README.md` and list it in the commit message or handoff.
- Docs and UI copy never state a specific rate, threshold, amount or age. Refer to the figure
  by id so there is one place to update. Two exceptions, both with the source next to the
  number: `docs/rule-changes/<year>.md` (it describes what changed) and test files (worked
  examples).

## Data that is not per income year

Pension ages (riktålder, lowest age for inkomstpension and premiepension) depend on birth year,
not income year, and most of them are forecasts. They live in
`packages/rules/data/pensionsaldrar.ts` with one source and read date for the table, and each
row says whether its ages are decided or forecast. The UI must say "enligt prognosen" for the
forecast ones.

Payout rules of occupational pension schemes (earliest age, ordinary age, shortest and longest
fixed period) come from the collective agreement texts and the default insurers' terms. They
live in `packages/rules/data/tjanstepensionsavtal.ts`, each scheme with its sources. The
tax-law floor (inkomstskattelagen 58 kap. 10-11 §§) is in the yearly figures.

## What "year" means

The data year is the **inkomstår** (income year): the calendar year in which the income is
earned or the capital is held. `data/2027/` holds every figure needed to compute tax and
pension amounts for income year 2027, even when the figure was set or measured earlier. For
example, a rate measured at the end of November the year before goes into the year it is used
for, with the measurement date in `notes`. Tax that is assessed and paid the following year
still belongs to the income year it is computed for.

The engine never falls back to another year. Asking for a year without data, or with a missing
required figure, is an error, not a guess.

## Data shape

One folder per year under `packages/rules/data/<year>/`, written as TypeScript modules that
export typed `Figure` entries (types in `packages/rules/src/figure.ts`). TypeScript, not JSON,
so a malformed entry fails the typecheck; the validator test catches the rest.

```ts
{
  id: "isk.schablonintakt.tillagg",        // stable id, used in traces and saved plans
  value: "12.34",                          // decimal string, exactly as the source states it
  unit: "percent",                         // see units below
  appliesTo: { from: "YYYY-01-01", to: "YYYY-12-31" },
  source: { title: "...", url: "https://www.skatteverket.se/...", readOn: "YYYY-MM-DD" },
  notes: "...",                            // optional: edge cases, derivation, measurement date
}
```

(The id and value above illustrate the shape only. They are not a verified figure.)

- `value` is always a decimal string with `.` as the decimal separator and no thousands
  separator: `"12345"`, `"12.34"`. Never a number literal, so no float ever enters the data.
  See ADR 0003 for how the engine turns it into exact amounts and rates.
- Units: `SEK` (kronor; converted to öre by the engine), `percent` (as printed, `"12.34"` means
  12.34 %), `multiplier` (a factor, for example a threshold stated as a multiple of a base
  amount), `years`, `months`.
- Figures that vary by place or bracket (for example municipal tax per municipality) are a
  table entry: a keyed list of values under one id, with one source for the table.
- Rounding is a rule, not an implementation detail. Where the law or Skatteverket rounds an
  amount to a given unit and direction, the code that does it names the source in a comment,
  the rounding appears in the trace, and an official worked example tests it. (The `Figure`
  shape holds numbers, not directions, so the rounding itself lives in code.)
- When an authority has not yet published a figure for the year but the law plus verified
  figures determine it, the engine computes it and does not store it. Derived values are never
  entered as data.

Old years are never edited to reflect new rules. A correction to a past year (the figure was
wrong when entered) is a separate commit that says what was wrong and cites the source.

## What the engine has to cover (build in this order)

1. Base amounts and yearly constants the other rules depend on.
2. Income tax on earned income and on pension income, including the age-dependent differences.
3. Capital accounts: ISK and KF (standard-rate taxation), and ordinary accounts (gains tax).
4. State pension: earning it, the ages at which it can start, how the start age changes it.
5. Occupational pension: the main schemes, earliest payout age, payout periods.
6. Löneväxling: thresholds and the effect on state pension and benefits.
7. Things that interact with the above and are easy to miss (for example how capital income and
   pension income combine in one year). List each interaction you find in this file under
   "Known interactions".

For each area: find the official description, write worked examples from it as tests, then
implement until they pass.

## Known interactions

- Löneväxling lowers the salary that state pension rights are computed on. Rights are lost
  when the salary after the exchange, minus the allmän pensionsavgift (rounded to hundreds),
  falls below 7,5 inkomstbasbelopp. That point is slightly below 8,07 inkomstbasbelopp.
- The employer's saving on löneväxling depends on the employee's age: full arbetsgivaravgifter
  are not paid for those who had reached 67 at the start of the year.
- A scheme's shortest payout period can be stricter than the tax law's. ITP 1 has no
  three-year exception; SAF-LO has one on conditions.

- The skattefria grundnivån is shared by one person's ISK, kapitalförsäkring and PEPP. ISK is
  counted first. It is a deduction in kapital, capped at the grundnivå times the schablonsats.
- The schablonintäkt is ordinary capital income. It is netted against other capital income and
  deficits, so the effective ISK tax rate only holds when net capital income is positive.
- A rule can refer to the base amount of a different year than the income year (seen in the
  3:12 rules). Check which year each rule means before multiplying.

## Years beyond the latest data

Projections run decades ahead; verified data exists only for published years. The simulation
does not invent future figures. It applies the latest verified year's rules and lets amounts
that are indexed in reality (base amounts and thresholds tied to them) follow an indexation
assumption that the user can see and change. Every such year is marked in the trace as
projected with that year's rules. The method is ADR 0009: today's money, the latest rules
held constant, a real return supplied by the caller.

## Testing

- Test-first with worked examples taken from official material (Skatteverket's and
  Pensionsmyndigheten's own examples and calculators). Each test names the page it comes from
  and the date it was read.
- Property tests (fast-check) for invariants: tax is never negative, more gross income never
  gives less net income unless a documented threshold effect says so (and then a test names it).
- A validator test runs over every data year: ids unique, values valid decimal strings,
  `source.url` on an accepted domain, `readOn` a real date, `appliesTo` inside the folder's year.
- A yearly regression suite (Phase 1 onward, in `packages/rules/test/regression/`): the same
  fixed situations run under each year's rules, so a new year's data shows its effect clearly.
- Test situations are invented personas. Never commit a real person's figures, including
  Drake's; keep those in a git-ignored `private/` folder.

## Adding a year

Use the `add-rule-year` skill. In short: copy nothing blindly, re-verify every figure against
the new year's official pages, run the regression suite, and write what changed in
`docs/rule-changes/<year>.md` in plain language that can be turned into the Swedish user notice.
