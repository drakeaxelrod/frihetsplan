# r/firesweden: is there demand for a paid Swedish FIRE tool?

Read 2026-12-22 in a browser: the top-of-all-time list, about eleven months of new posts,
seventeen threads and ten searches inside the subreddit. Opinions of a small community, not a
survey; no figure in the product comes from it. Nobody is quoted by name. An earlier note on
one thread is in `reddit-firesweden-2026-12.md`.

## The community
- Created 2019. Milestone posts say 3 000 members in September 2024 and 5 000 in July 2025.
  The page shows about 4 500 weekly visitors. Around seven posts a month in 2026, typically
  10 to 60 comments.
- Rule 2 is "No advertising for products", and the moderators enforce it.

## The thread about calculators
https://www.reddit.com/r/firesweden/comments/1u283ge/fire_calculators/ was posted 2026-06-10
(score 57, 59 comments). Its author's account is five years old with a history, not a
throwaway. The tool it presents, maclaine.se/finance, is free, without accounts or ads, and by
December covers some twenty tools in Swedish and English, among them a FIRE projection with
the bridge to the pensions, a household, the order of withdrawals and a page of sources.

## What people use, and miss
- A spreadsheet is the default. minPension is the reference for pension forecasts; people
  complain that it cannot show stopping before 55 and forecasts on today's wage.
- At least six free Swedish simulators appeared in thirteen months: maclaine.se, firefakta.se,
  slutajobbakollen.se, pensionsplaneraren.aretera.se, planhumans.com and others.
- Asked for most often, in this order: ISK against an ordinary account against
  kapitalförsäkring when withdrawing; what pension is left after stopping early and the bridge
  to 55 or riktåldern; löneväxling and tjänstepension that is locked in; a safe rate of
  withdrawal on Swedish data; moving abroad (SINK, five-year payout); couples and children;
  part time and Coast FIRE; fear of rule changes.

## Willingness to pay
- No statement of the kind "I would pay for this" was found. Two posts gauging interest in an
  app scored zero; a reply says this audience watches recurring costs and dislikes
  subscriptions. A budget app at 49 kr a month met the objection that banks do the same free.
- A moderator calls the market for calculators "saturated" and the existing web apps "more
  than sufficient", and says no more links to tools will be allowed.

## Tracking over time
Thin evidence, and against: monthly tracking in a spreadsheet is called enough, and typing the
figures in by hand is valued. One request for a combined growth graph across brokers got "built
my own Excel". Milestone posts are the most upvoted kind of post.

## Trust
For: runs locally, no account, no company behind it, sources with dates, an author who fixes
things from feedback. Against: tools that look built by AI are noticed and mocked, and users
check details themselves and catch errors (net against gross, a pension missing from income).

## Reading
No evidence of demand for a paid tracker at 399 kr a year in this community, and some against
it. The planning questions are real and recurring, but free tools answer them, one of them
broader than Frihetsplan. The subreddit cannot be used to launch a product that is sold. What
Frihetsplan has that the free tools were not seen to have: the working and the rule behind each
figure, tjänstepension rules per agreement, runs through history, and following a plan over
time. Whether anyone pays for the last of these is not shown by anything read here.

## Built from this list, 2026-12-22
- **Spending that changes** ("mortgage amortisation", children): a lasting decrease or
  increase in the spending from a given year (`utgiftsandringar` in `packages/sim` and the
  plan form). A change that has started counts from the plan's first year; a decrease past
  zero is refused; "10 % higher spending" scales the changes too; where a level of spending
  is tried or read out, the page says the changes come on top.
- **Saving that stops while the wage goes on** (Coast FIRE) was built the day before.

## Tried and taken out
- **Money to have left at the end** ("deplete or preserve"). A first version put the amount
  in as money going out in the plan's last year. The review showed what that does: the
  amount has to be there net of tax on a sale, a plan with the money is told that it "runs
  out", and the kept amount is counted as spent in the tax over the plan, the comparison of
  withdrawal orders and the "left on the accounts" columns. Done properly it is a
  requirement on the last year's closing balance, reported by itself, and every place that
  says "the money runs out in year X" has to tell the two apart.

## Not built, and why
- **What the pension becomes after stopping early.** It needs the pension capital, a return
  on it and each scheme's divisor, none of which we have from a source. The result says that
  a ready-made forecast assumes work until the payout.
- **Moving abroad (SINK).** The tax depends on the treaty with each country.
- **A lower wage for some years before stopping** inside the plan. The calculator for working
  less covers one year; in the plan it is one more change to the model with the same reach
  as the two above.
- **Importing from minPension.** There is no interface for it.
