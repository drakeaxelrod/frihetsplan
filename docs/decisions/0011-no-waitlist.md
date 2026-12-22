# 0011: No waitlist; the price is tested at launch

- Status: accepted
- Date: 2026-12-15
- Amends: 0005 (how the launch price is set), roadmap Phase 2

## Context
Phase 2 planned a waitlist with a price test: collect email addresses and show each visitor
one of three candidate prices. A waitlist page was built on 2026-12-15 (commit 8d24b8c) and
removed the same day, before it was switched on. Reasons:

- The paid service is released when it is ready. There is no gap in which people must wait,
  so nothing is gained by collecting addresses first.
- The site is not indexed and has no visitors yet. A list would stay empty.
- A sign-up is not a payment. The price comparison it gives is a weak signal.
- Email addresses are personal data. Holding them means a database, a privacy notice, a
  retention rule and deletion on request, for little in return.

## Decision
- No waitlist and no price test before launch. The site collects no personal data until the
  paid service opens with accounts (Phase 5).
- Launch at 399 kr per year including VAT, the expected price in ADR 0005 and
  `docs/research/pricing-2026-12.md`. Founding subscribers keep their price. Real payments in
  the first months decide whether it is raised for new subscribers.
- No visitor measurement in Phase 2. Whether and how to measure is decided, with its own ADR,
  when there is a paid service whose conversion matters.
- `/integritet/` says what the site does and does not handle today. It is rewritten before
  accounts exist.

## Consequences
- Nothing tells us about demand before the paid service is built. The free calculators and
  what people search for are the only early signals.
- The Supabase project created on 2026-12-15 is unused until Phase 5 (accounts and saved
  plans). Free projects pause after a week without activity. Brevo is unused until there is
  email to send.
- If the waitlist is wanted later, commit 8d24b8c has the page, the insert-only table and the
  tests.
