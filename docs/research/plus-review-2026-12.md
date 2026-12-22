# Fifth external review: Plus, conversion and retention, 2026-12-17

Handed over by Drake on 2026-12-17. A summary of the review and what was done the same day.
The reviewer used the public desktop site, the planner with an invented household and the
Plus example; no account, purchase, phone or other browser.

## The reviewer's verdict
Identity, typography, the free calculators and transparency score 8.5 to 9. The weak scores
are the Plus value proposition (6.5), the path to buying (5.5), retention (6) and commercial
readiness (5). "The biggest remaining opportunity is making Plus feel like something people
would actively miss if they cancelled." Proposed framing: Gratis answers "När kan jag sluta
jobba?", Plus answers "Hur kan jag nå dit tidigare?", and Plus over time answers "Är jag
fortfarande på rätt väg?".

## Faults, and what was done
| Point | Done |
| --- | --- |
| "Skapa konto för Plus" opened the sign-in form | Fixed: it goes to the create-account tab |
| Pricing presented Plus as purchasable with a refund promise, while Om and Villkor said it had not opened | Pricing was the one that was wrong: payment is switched off (ADR 0014). The card now says "öppnar snart", the note says it cannot be bought yet, and the refund line shows only when payment is on. Om says the same and names the price |
| Nothing about who is behind the site, how accuracy is tested, how errors are reported, what happens to data | Om now says how the calculations are checked and when the rules were last checked, what can be read, exported and deleted with and without Plus, and that the service is not yet run by a registered company. Name and contact details are Drake's to add |
| The upgrade prompt sent the visitor to a different invented household | The planner now shows one figure from the visitor's own plan: what it takes in extra saving to stop in the year in the plan with the careful return, or one year earlier when the plan already holds. Then the link to the example |
| Pricing button loop | With payment on, the main button is "Skaffa Plus · 399 kr per år". In the example, each section has its own prompt that leads to the visitor's own plan |
| The target solver is buried | It is the Plus section on the front page: "Vad krävs för att sluta ett år tidigare?", with the example's own three rows (0, +2 200, +5 100 kr per month) |
| Seven benefits with equal weight | Grouped under three outcomes: reach the goal earlier, understand what the plan can take, follow the development |
| Three years that need careful reading (2040, 2042, 2044) | One row on the tracking page: the year in the plan, earliest when the plan was saved, earliest now, and the margin |
| "Räknar." collapses the result | In the target solver the earlier answer stays in place, dimmed, until the new one is ready |

## New from the review
- **How much of the saving the plan needs** (the reviewer's "financial freedom budget"): the
  lowest monthly saving with which the plan holds with the ages in it, and the room above
  that. In the Mål section. It says what the calculation tolerates, not what to do with the
  money.

## Not built, and why
- **Working-hours simulator.** Part-time work changes the pension that is earned. The engine
  has no sourced model for how pension is earned, so the pension side would be a guess. It
  needs the rules for earning allmän pension and the premium rules of the tjänstepension
  agreements, verified from official sources, first.
- **Quarterly report, annual statement.** The pieces are on the overview; a report that can be
  kept or printed is its own piece of work.
- **Per-plan rule monitoring with a split per rule change, and history of model changes.**
  Saved plans are already recalculated with a new year's rules on the account page; the split
  per rule is not built.
- **Imports from brokers and banks.** Still no sample files to build against.
- **Life-event timeline, household invitation, freedom curve, crisis replay, a trial.**
- **A domain of its own.** Drake's decision and purchase.
- **A waiting list.** Still no (ADR 0011): an account can be created now and holds nothing
  until the user saves something.
