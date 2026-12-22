# 0018: Accounts with a password, and sign-in through Google

- Status: superseded by ADR 0023 on 2026-12-22; the code it describes has been removed
- Date: 2026-12-17
- Changes: 0013 (sign-in was by emailed code only, with "no passwords, no social logins")

## Context
ADR 0013 chose one way in: an email address and a one-time code, with the account created
the first time someone signed in. Drake tried it on 2026-12-17 and said it does not read as a
way to make an account ("not just a skicka kod"), and asked for sign-up through Google and
the like. A product that asks for money needs sign-up to look like what people know: create
an account, sign in, forgot password, change address.

## Decision
- **An account is an email address and a password.** `/konto/` has two tabs, "Logga in" and
  "Skapa konto". A new address is confirmed with a six-digit code before the account works.
- **Password rules: length only.** At least 10 characters, no rules about which characters,
  nothing that expires. Enforced by the auth service (`minimum_password_length`); the site
  states the same number (`apps/web/lib/inloggning.ts`).
- **Forgotten password:** a code by email and a new password in the same step. No links in
  any email; all four messages (confirm, one-time code, new password, change address) carry a
  code.
- **The one-time code stays** as another way to sign in to an existing account. It no longer
  creates accounts.
- **Signed in:** change password (also how someone who only ever used a code chooses one),
  change address (confirmed by a code to the new address), sign out here or everywhere.
- **What the forms reveal:** a wrong address and a wrong password give the same text. Asking
  for a one-time code or a new password for an address without an account shows the same next
  step and sends nothing. Creating an account on an address that has one says so: the auth
  service answers that way itself, and the message helps a user who forgot they signed up.
- **Google:** a "Fortsätt med Google" button (`LEVERANTORER`), which sends the browser to
  Google and back to `/konto/` with a one-time code that the site exchanges for the session
  (PKCE). No script from Google is loaded on the site. An address that already has an account
  here signs in to that same account. Switched off until a Google OAuth client exists and is
  entered in the Supabase dashboard; the button would otherwise lead to an error page.
- **What Google sign-in stores:** Google passes the address and also the name and picture of
  the Google account, and the auth service keeps them with the account. `/integritet/` has to
  say so before the button is switched on; today it says no name is stored.

## Not done
- Switching Google on. Needs from Drake: an OAuth client in Google Cloud (type "Web
  application", authorised redirect `https://yintrblecniafpjtlahb.supabase.co/auth/v1/callback`),
  its id and secret entered under Authentication, Sign In / Providers, Google in the Supabase
  dashboard, then the privacy text, `NEXT_PUBLIC_GOOGLE_INLOGGNING=ja` (or the constant) and a
  release. Google shows the Supabase project's address on its consent screen until the site
  has its own domain set up for the auth service.
- Other providers. Apple needs a paid developer account; Microsoft and others are one more
  entry in `LEVERANTORER` and one more client to register. BankID stays out (non-negotiable 4
  in `AGENTS.md`).
- A second factor, and checking passwords against lists of leaked ones (the latter is part of
  Supabase's paid plan).
- A real sign-up on the live site after this change. Every flow was run against a local auth
  service with a real browser; the live project got the same settings through the dashboard.

## Alternatives considered
- **Keep codes only and reword the page.** Cheapest, and safest against weak passwords, but it
  is the thing that was just found confusing.
- **Passkeys.** Better than passwords where they work; support in the auth service is not
  there yet for this setup. Revisit.

## Consequences
- A password is one more secret that can be weak or reused. Length-only rules and the code by
  email for recovery are the mitigations; a second factor is the next step if accounts hold
  more than plans.
- The auth settings and the email templates live in the dashboard and are not applied from
  the repository (ADR 0013). `supabase/config.toml` and `supabase/templates/` hold the same
  values and are what local development uses; change both.
