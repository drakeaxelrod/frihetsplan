# 0013: Accounts and saved plans on Supabase

- Status: superseded by ADR 0023 on 2026-12-22; the code it describes has been removed
- Date: 2026-12-16

## Context
The paid service saves plans so they can be opened on another device and re-checked each
year (ADR 0005). That is the first time the product stores personal data. The site is static
files (ADR 0004, ADR 0010), so storage and sign-in need a service. Calculation stays in the
browser; only what the user typed is stored.

## Decision
- **Service:** one Supabase project in an EU region: Postgres, Auth and the Data API. The
  browser talks to it directly with the publishable key. `@supabase/supabase-js` is bundled
  with the site; nothing is loaded from another origin at run time.
- **Sign-in:** (changed by ADR 0018: accounts now have a password, and Google sign-in is
  built.) Originally: an email address and a six-digit one-time code sent to it. No passwords, no
  BankID, no social logins. The session is kept in the browser's local storage, which is
  strictly necessary for staying signed in and is only written after the user signs in.
- **What is stored:** the email address; saved plans as the text typed into the plan form
  (`PlanData`, versioned) with a name the user chooses and the rule year; whether and until
  when the account has access; purchases (amount, time, the payment provider's reference).
  No names, addresses, personal identity numbers or card details.
- **Who can read it:** row level security on every table. A signed-in user reaches only their
  own rows. Access and purchases can be read but not written by the user; they are written by
  server-side functions with the secret key (payment ADR). Nothing is exposed to the Data API
  unless a migration grants it.
- **Paid means server-checked where it matters:** creating and changing saved plans requires
  valid access, checked in the database. Reading, exporting and deleting one's own plans and
  deleting the account never require payment.
- **Encryption:** in transit and at rest by Supabase. Plans are not encrypted with a key only
  the user holds: a sign-in by emailed code has no secret to derive one from, and a separate
  passphrase that cannot be recovered would lose people their plans. The page on personal data
  says plainly that we can technically read saved plans and do not.
- **Deletion and export:** the account page deletes the account and everything with it
  (`radera_konto`, cascading foreign keys) and downloads the saved plans as a file.
- **Schema and settings in the repository:** `supabase/migrations/` and `supabase/config.toml`,
  applied by Supabase's GitHub integration when they reach `main`. The same files run a local
  copy for development (`supabase start`, needs Docker).
- **Email:** sign-in codes are sent through Brevo's SMTP service, set in the Supabase
  dashboard (the password is a secret and is not in the repository).
- **Set up on 2026-12-16** for the project `yintrblecniafpjtlahb` (eu-west-1): the GitHub
  integration applies migrations and deploys functions; the site URL, SMTP and the email
  template (`supabase/templates/kod.html`, six-digit code valid 15 minutes) were set in the
  dashboard, because the integration does not apply the `[auth]` part of `config.toml`.
- **The SMTP key expires.** The Brevo key named "supabase" expires on 2027-12-16, and earlier
  after 90 days without use. When it does, no sign-in code can be sent. Create a new key in
  Brevo and put it in the Supabase dashboard before then.
- **The sender is a personal address** until the site has its own domain. Brevo flags that as
  not recommended; such mail is more likely to be treated as spam. Verify the domain in Brevo
  and change the sender when the domain exists.

## Alternatives considered
- Our own server and database: more to operate and secure for one person.
- Storing plans only in the browser: free and private, but no second device, no yearly check
  by email, and lost when browser data is cleared. Kept as the behaviour without an account.
- End-to-end encryption with a passphrase: see above.
- Passwords: one more secret to leak and reset.

## Consequences
- Supabase (and Brevo for email) process personal data for us: data processing agreements,
  and both are named in `/integritet/`. Supabase is a US company; the data is stored in the
  EU region chosen for the project.
- The free Supabase plan pauses a project after a week without activity and has no backups
  to restore from. Before taking payment, move to the paid plan or accept and state the risk.
- A leaked publishable key is harmless; a mistake in a policy is not. Policies are tested
  against a local database (`tools/` test, see `docs/architecture.md`) and reviewed before
  each change.
- The site now writes to local storage for signed-in users. The text on the pages that says
  nothing is stored is changed to say what is stored and when.
