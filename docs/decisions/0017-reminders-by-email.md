# 0017: Reminders by email

- Status: superseded by ADR 0023 on 2026-12-22; the code it describes has been removed
- Date: 2026-12-17
- Builds on: 0013, 0014, 0015

## Context
Following a plan only works if the user comes back each quarter, and the subscription
strategy (an outside document, not kept in this repository) names a reminder as part of what
Plus is for. Separately, ADR 0014 left two notices unbuilt: the one the law on automatic
renewal requires before a yearly subscription renews, and a courtesy notice before a single
paid year ends. The yearly subscription is switched off until the first of these is sent.

## Decision
One function, `skicka-paminnelser`, sends three kinds of email, decided by the pure logic in
`supabase/functions/_shared/paminnelser.ts`:

- **Time to check in.** Only to a user who has turned it on under Konto, who has valid access,
  whose latest check-in is at least 90 days old, and who has not had this email in the last 90
  days. Off by default.
- **A yearly subscription is about to renew.** Sent once per renewal date, between 45 and 31
  days before it. Not optional: it is a notice about the agreement. With less than 31 days
  left it is not sent at all, since it would then be too late to count; the window gives a
  failing schedule two weeks to recover.
- **A single paid year is about to end.** Sent once, in the last 14 days. Not for access given
  by hand.

How it is put together:

- **No figures in an email.** An email says that it is time and links to the site. Balances,
  plans and results stay where they are.
- **What is stored:** table `paminnelser`, one row per user: the choice, when the check-in
  reminder was last sent, and which end date the latest notice was about. A user can read
  their row and change only the choice (column grants); the function writes the rest with the
  service role.
- **Who may call it:** only a caller with the shared key `PAMINNELSE_NYCKEL` (at least 32
  characters) in the `x-paminnelse-nyckel` header. Without that secret, `BREVO_API_KEY` and
  `AVSANDARE_EPOST` set, the function answers 503 and sends nothing. `?torr=1` counts what
  would be sent without sending. The response holds counts only.
- **Sending:** Brevo's transactional API, the same processor that already sends sign-in
  codes. Plain text.
- **Schedule:** `.github/workflows/paminnelser.yml`, once a day, which does nothing until the
  repository secret `PAMINNELSE_NYCKEL` exists.
- **On the site:** the switch under Konto is shown only when `PAMINNELSER_AKTIVA` is on
  (`apps/web/lib/erbjudanden.ts`), so that the site never offers an email nobody sends.

## Not done
- Switching it on. That needs, from Drake: a Brevo API key and a sender address set as
  function secrets, a random `PAMINNELSE_NYCKEL` set both as function secret and as
  repository secret, then `NEXT_PUBLIC_PAMINNELSER=ja` (or the constant) and a release.
- A run against the real project. The rules are unit-tested and the table's access rules are
  checked against a local database; the function itself has not sent a real email.
- The yearly subscription stays off until the renewal notice has been seen to arrive for a
  real test subscription, and the wording and the timing have been through the lawyer's
  review together with the terms.
- A monthly report. An email with the month's figures would put financial data in an inbox;
  that needs its own decision.
- An unsubscribe link that works without signing in. The check-in reminder is turned off
  under Konto.

## Alternatives considered
- **pg_cron and pg_net inside the database.** Keeps the schedule next to the data, but puts
  the function's key in the database and is harder to see and to stop than a workflow file.
- **Stripe's own renewal email.** Could not be confirmed to allow 30 days (ADR 0014).
- **Reminders on by default.** More check-ins, but an email nobody asked for; the choice stays
  with the user.

## Consequences
- One more thing that can fail quietly. The workflow fails loudly when the function answers
  with an error, and the response counts failed sends.
- The function reads every user with valid access once a day. Fine at this size; it needs
  paging before a few thousand subscribers.
- `/integritet/` says that the choice and the time of the latest notice are stored.
