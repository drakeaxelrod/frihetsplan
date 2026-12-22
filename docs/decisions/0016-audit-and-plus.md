# 0016: Acting on the UI/UX audit and the subscription strategy; the paid tier is "Plus"

- Status: accepted
- Date: 2026-12-17
- Builds on: 0015

## Context
Drake handed over two external reviews on 2026-12-17:
a UI and UX audit and a subscription strategy, both written outside the project in December 2026 and not kept in this repository.
The audit's main points: the route to a first estimate was too long, two different results
sounded contradictory, a full progress bar could be read as "you can retire today", and the
tracking page buried its main outcome. The strategy's main point: charge for keeping a
household on course, not for saving and printing, and start with features that reuse the
calculations that exist.

## Decision: what was done now

**Clarity (audit pass 1)**
- The plan's result asks two questions and answers them separately: "Can you stop at the age
  you chose?" and "When can you stop at the earliest?", in one table with a row per return
  assumption. It says that the three assumptions carry no probabilities.
- A calculation that leaves something out because a field is empty says so beside the answer
  ("Preliminär beräkning"), with a link to the field. An explicit 0 is an answer; empty is not.
- The full progress bar is gone. The dashboard answers three questions in words: does the
  saving suffice if the plan is followed; could the user stop paying in today (with the krona
  gap, and a ratio that is never rounded up to complete); when is the earliest year.

**Completion (pass 2)**
- The form starts with everything a first estimate needs: who, birth year and stopping age,
  kommun and spending; then wage and savings. Pensions and the finer settings are folded
  away, with a line saying what they currently hold.
- Missing fields are links that open the right section and put the cursor in the field.
- Amounts are grouped the Swedish way when the field is left.
- The draft of a plan is kept in the tab (session storage) and comes back after visiting other
  pages; the page says so and has "Rensa utkastet". `/integritet/` describes it.

**Product value (pass 3)**
- The paid tier is called **Frihetsplan Plus**; the free one **Frihetsplan Gratis**.
- The tracking page leads with the earliest year and how it moved from the original plan,
  then three facts, then the chart with what changed since last time. No stranded card.
- A first reverse calculation: the extra monthly saving needed to stop in a year the user
  picks, for each return assumption, checked by running the answer through the projection.
- Pricing: actions aligned, the yearly saving against monthly stated, the primary action shows
  Plus working with example figures, account creation is a link.
- A quiet next step sits right under the first result for visitors.

**Polish (pass 4, partly)**
- Navigation: Bygg din plan, Räknare, Uppföljning, Pris, Om, and Logga in or Konto.
- The first screen is tighter; trust statements are plain text, not pill shapes; "Se ett
  exempel" jumps to the working chart. A skip link, and anchors that clear the header.
- Charts: the band is labelled as a span between assumptions, not a probability; the last
  check-in is labelled.

## Done afterwards, 2026-12-17
- From the audit: the header gets lower after scrolling; end labels that are moved apart get
  a leader line; the years between the last wage and the first pension are marked in the
  income chart; the first year the careful line is empty is marked in the savings chart; a
  removed pension row with content can be brought back; the ISK calculator explains its empty
  state and links on to the plan; jump links between form and result on a phone; 44 px touch
  targets in the header; no horizontal overflow at 320, 375, 390 and 768 px in either theme
  (checked in headless Chromium).
- From the strategy: milestones (buffer, a year of freedom, no more deposits, the careful
  target, stop today), stress tests one at a time (a fall in the markets, lower pensions,
  higher spending, a longer life), the highest spending the plan holds for, one-off amounts
  in a given year (in the engine, `handelser`), several check-ins at once from pasted rows or
  a CSV file, and reminders by email (ADR 0017, built and switched off).
- A plan for the usability test: `docs/usability-test.md`.

## After the second review, 2026-12-17
`docs/research/second-review-2026-12.md` lists the reviewer's points and what was done about
each: an example on the front page that the visitor can move, a headline answer in the plan
result, what-if previews, "I have none" as an answer, the tracking page in sections, visual
milestones, stress tests with their margin, and what a purchase costs in years.

## Added for renewal, 2026-12-17
The second review's main point was that the open question is renewal. Two things built for
that, both in the tracking page:

- **Uttag:** the withdrawal plan year by year after the wage stops (what is taken out, the tax,
  what each kind of account holds), and the same plan with the accounts used in every other
  order: outcome, tax over the plan, what is left, and tax still owed on gains. It shows what
  the calculation gives and ranks nothing. Start ages for pensions are not compared, because
  the amount changes with the age and only the user's own forecast has the new amount.
- **How the earliest year has moved:** the year worked out from the accounts at each of the
  last twelve check-ins, with today's plan and rules.

Also: "Vet du inte?" under the form's harder fields, with where the figure is found and, where
it can be worked out from what is typed, a value to start from (`apps/web/lib/forslag.ts`):
the riktålder as an age to try, and wage after tax less saving as spending. No suggestion is a
figure of our own, and none is filled in without a click.

## After the fifth review, 2026-12-17
`docs/research/plus-review-2026-12.md`. The pricing section no longer presents Plus as
something that can be bought while payment is off; the planner's prompt uses the visitor's own
figures; the target solver is the Plus section on the front page; the tracking page shows the
three years in one row; and the Mål section shows how much of the saving the plan needs.

## After the review of 2026-12-21
`docs/research/review-2026-12-21.md`. The solver stops at the wage after tax and shows the
saving as a share of it; the front-page example has its sliders in two rows with the wage after
tax under them; Frihetskurvan is first in Scenarier and shows the saving that moves the year;
the margin is drawn as bars; and a check-in keeps the year the site showed that day, which the
database does not let anyone change afterwards.

## Not done, from the two documents
- Testing on real phones, with a screen reader and at 200 % zoom. It cannot be done from a
  headless browser.
- The moderated usability test itself. Nothing here has been tried on a person who did not
  build it.
- Import in a bank's or a broker's own export format. No sample files to build and test a
  parser against; the import reads the columns the page describes.
- A monthly report by email (ADR 0017 says why), saved side-by-side Swedish decisions, a
  partner invitation, lean and fat targets as named milestones. Monte Carlo stays out for the
  reasons in ADR 0012.
- One-off amounts are after tax and the projection computes no tax on the event itself (a
  sale of a home, for example). They are not drawn on the charts yet.

## Consequences
- Free now includes less than before only in wording, not in function: every calculation that
  was free still is. What Plus adds is the ongoing part.
- The tracking features are information about the user's own figures. The reverse
  calculation says what the projection needs, never what the user should do
  (`docs/compliance.md`).
