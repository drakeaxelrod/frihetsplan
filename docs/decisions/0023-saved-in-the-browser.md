# 0023: Saved plans live in the browser; no accounts and no backend

- Status: accepted
- Date: 2026-12-22
- Supersedes ADR 0013 (accounts on Supabase), ADR 0014 (payment), ADR 0017 (reminders by
  email) and ADR 0018 (passwords and outside sign-in).

## Context
Accounts existed so that a paid service could save plans and follow them over time. With
nothing sold (ADR 0022) the accounts were left holding personal data for a free tool run by
one person: a database to keep alive and secure, sign-up emails anyone could trigger to any
address, a contact table open to the internet, and the duties of a data controller. The
community the tool is for says it trusts tools that run locally without a sign-up
(`docs/research/reddit-firesweden-demand-2026-12.md`).

## Decision
- **No accounts, no database, no server functions, no email.** The Supabase project and the
  mail provider are closed, and their code is removed from the repository: `supabase/`,
  `tools/policy-test`, the sign-in and account components, the reminders workflow.
- **Saved plans and check-ins are kept in the browser's localStorage**, one JSON value with a
  version, through `apps/web/lib/lagring.ts`. At most 20 plans and 600 check-ins, as before.
- **Everything is free to everyone.** What used to need an account (saving, tracking, the
  report, withdrawals, runs through history) works for any visitor.
- **A file is the backup and the way to move.** "Mina planer" downloads everything as a JSON
  file and reads such a file back in, replacing what is there. A plan can also be handed over
  in a link (`apps/web/lib/dela.ts`).
- **Whatever is read from storage, a file or a link is treated as input from a stranger**:
  size-capped, validated field by field, rows that cannot be read dropped.
- **The contact form is replaced by an email address.**

## Consequences
- The site stores no personal data. The privacy page says what stays in the browser and what
  the web host sees.
- Plans do not follow a person between devices, and they are gone if the browser's data is
  cleared. The page says so where plans are saved and offers the file.
- The Content-Security-Policy allows connections to the site itself only.
- Plans saved in the earlier accounts were not migrated: the service had not been announced
  and the database was deleted by its owner.
- Bringing accounts back would be a new decision, with the earlier ADRs as a starting point.
