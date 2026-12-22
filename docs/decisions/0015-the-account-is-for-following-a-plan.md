# 0015: The paid account is for following a plan over time

- Status: accepted
- Date: 2026-12-17
- Amends: 0005 (what is free and what is paid), 0011 (visitor measurement stays undecided)

## Context
Drake reviewed the site on 2026-12-17: it looked like a set of free calculators with a login
attached. Nothing told a visitor why to create an account, almost everything was free, and
what was paid (saving a plan) is something any free site could copy. The products he pointed
to as the standard (ProjectionLab, Copilot, Monarch, Savr) are applications people return to:
a dashboard, their own numbers over time, progress against a plan.

A calculation can be copied. A person's own history cannot. The product already promised
"Am I still on track?" (`docs/product.md`, question 6) and never built it.

## Decision
- **The account is for following a plan** (`/uppfoljning/`). The user checks in what their
  accounts are worth, as often as they like. The page shows the sum against what the plan
  expected for that day, how much of the change since last time was paid in and how much was
  the market, and the earliest year to stop working recalculated from the real balances, next
  to what the plan said.
- **No bank connections.** Check-ins are typed (file import from a broker's export can come
  later). This keeps non-negotiable 4 and is also the honest scope for one person to run.
- **Free without an account:** every calculator with its working, and building a whole plan
  for one or two people with three return assumptions.
- **Paid, with an account:** saved plans, following the plan, the plan through history, what a
  new year's rules change, comparing plans, printing. The plan page shows a card saying so
  where the paid parts would be.
- **Visitors see it working.** Without an account, `/uppfoljning/` shows the dashboard with
  invented figures, labelled as such, and the home page shows the same. The home page has a
  pricing section and the header links to it.
- **Look and feel** follows the same standard: glow backgrounds, a floating header, large
  sans-serif headings, the product shown large, charts with gradient fills and milestone
  markers. Light and dark by choice.

## Added the same week
- On the dashboard: how far the user has come (what is needed in the accounts today for the
  plan to hold, with and without further saving), what moves the year (the earliest year to
  stop if saving or spending changes by set amounts), and the saving actually paid in per
  month against what the plan assumed. All of it is calculated by the projection for that
  household (`apps/web/lib/malbild.ts`); none of it is a rule of thumb, and none of it says
  what to do.
- Typography set as one system (see the last sections of `apps/web/app/globals.css`): Inter
  with optical sizing for text, Plus Jakarta Sans for headings, a 17 px body, a measure of
  about 68 characters, tabular figures where figures are compared.
- The mark is a swallow in flight with a flame for a wing, from artwork Drake chose on
  2026-12-16. Its green and orange are the site's colors. Trademark availability has not
  been checked; check before the name and mark are used commercially.

## Not built yet (in order)
1. An application layout for signed-in users (sidebar: overview, plan, following, tax per
   year, history), so the account feels like one place and not separate pages.
2. Wealth per account over the whole plan as a stacked chart with milestones.
3. Import of a broker's export file for check-ins.
4. A reminder by email to check in, and the yearly rule-change message.
5. Savings rate and "Coast FIRE" style milestones on the dashboard.

## Consequences
- Client-side gating stays a convenience (ADR 0005): the history view can be unlocked by
  someone who edits the page. Check-ins and saved plans are enforced in the database.
- The promise to subscribers is now ongoing use, so reliability of sign-in email and of the
  database matters more (ADR 0013: SMTP key expiry, the free database plan).
- "Is the user ahead or behind" is information about their own figures. The page must never
  tell them what to do about it (`docs/compliance.md`).
