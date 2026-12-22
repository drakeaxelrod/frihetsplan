# Security review before making the repository public

Done 2026-12-22 by an independent reader of the working tree and the whole history as it then
was, read-only and offline. The same day the accounts and the backend were removed (ADR 0023),
which took most of what the review looked at out of the picture. This is what holds now.

## What there is to attack
A static site on Cloudflare Pages. No server of our own, no database, no accounts, no email
sending, no third-party scripts. A visitor's saved plans are in their own browser's storage.

## In place
- **Headers** (`apps/web/public/_headers`): a Content-Security-Policy that allows the site
  itself only (inline script and style are allowed, which the static export and the theme
  switch need), HSTS, no framing, no referrer. Every page was loaded with the policy in a
  browser without a violation.
- **Input from a stranger**: a plan in a link (`apps/web/lib/dela.ts`) and a file read in on
  "Mina planer" (`apps/web/lib/lagring.ts`) are size-capped and validated field by field
  before anything is stored or drawn. Tests cover malformed input.
- **Workflows**: no `pull_request_target`, no event text in `run:` steps, actions pinned by
  commit, the CI job has a read-only token and no secrets. The rule checker can write to the
  repository and open issues; it runs on a schedule, not on pull requests.
- **The repository**: no secret, personnummer, `.env` file or private data was found in the
  tree or in any commit of the history as it was. The public repository starts from one
  fresh commit all the same; the earlier history is kept privately.
- **Dependencies**: `pnpm audit --prod` reported no known vulnerabilities on 2026-12-22.
- **Reports**: `SECURITY.md`, to security@frihetsplan.se.

## Still open
- **Protection of `main`** and "require approval for all outside contributors" under Actions,
  to be switched on when the repository is public.
- **`.claude/settings.json` pre-approves `pnpm` and `git add`/`commit` commands.** Running an
  agent with these settings on a stranger's branch runs that branch's scripts unprompted.
- The issue the rule checker opens contains text fetched from other sites and can be
  commented on by anyone: treat it as untrusted input.
