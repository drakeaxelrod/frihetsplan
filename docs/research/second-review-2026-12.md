# Second external review of the site, 2026-12-17

A follow-up to the first audit and the subscription strategy (outside documents, not kept here), handed over by
Drake on 2026-12-17 after the reworked site was live. This is a summary of the reviewer's
points, not the full text. The review covered the public desktop site and the Plus example;
it did not cover the signed-in experience, checkout, phones or the correctness of the
calculations.

## The reviewer's verdict
- Overall 8.1 of 10, up from 6.6. Largest gains: navigation, the form, subscription value.
- Weakest remaining: data visualisation (7.5), brand distinctiveness (7), pricing presentation.
- "Your biggest challenge has shifted from making Plus worth purchasing to making Plus worth
  renewing."
- Would consider paying 399 kr a year; unlikely to pay 99 kr a month. Enough to start testing
  paid acquisition once checkout works. Recurring value still uncertain.

## Points raised, and what was done the same day
| Point | Done |
| --- | --- |
| Make the home example interactive (sliders for age, saving, spending) | Yes: `LevandeExempel` |
| Say "Swedish tax rules" in the hero | Yes |
| More brand personality (illustrations, icon set, timeline) | No |
| The main result lost visual impact: lead with the age and the range | Yes: the headline box in the plan result |
| What-if previews under the result, without overwriting inputs | Yes: three, on a copy of the plan |
| No definitive "Nej" while wage, savings or pension are missing | Yes |
| Tell zero from missing: "I have no occupational pension" | Yes: a choice next to each notice |
| Plus is a long page: split into sections with their own navigation | Yes: Översikt, Mål, Scenarier, Risk, Avstämningar. "Min plan" and "Rapporter" are not sections yet |
| Milestones more visual, with the next one emphasised | Yes: progress bars and a "Nästa milstolpe" card. No projected dates |
| Coast FIRE shows 99,5 % where the figures give 99,599 % | Deliberate: rounded down so that nothing shows as reached early. Now said on the page |
| Stress tests: "holds to 2077" and "runs out 2077" look alike; show the impact | Yes: what is left at the end, or what would be needed today, and the earliest year under each test |
| Free pricing card has large gaps | Fixed |
| Advertise the strongest Plus features | Yes, in our own wording (no "exactly") |
| Monthly/yearly toggle | No: the monthly price is on the card in one line |
| Year labels overlap at the left of the income chart; crowded annotations | Fixed |
| "1 ifyllda", "2 av tre" | Fixed |
| 2041 and 2044 in one sentence on the tracking page | Reworded |
| "Din frihet i tid": what a purchase costs in time | Yes, in whole years: "Vad kostar ett köp i tid?". Days earned per year needs a finer model and is not built |

## Suggested next, not built
Monthly reports (ADR 0017 says why not by email yet), an interactive life-event timeline,
Avanza and Nordnet imports (no sample files), "personalised opportunities" (must not become
advice, see `docs/compliance.md`), tracking the retirement date over time, Monte Carlo (ADR
0012), mortgage and housing, pension withdrawal comparisons, a salary negotiation simulator, a
calendar of dates.
