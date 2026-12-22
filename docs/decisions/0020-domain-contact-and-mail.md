# 0020: frihetsplan.se, a contact form, and mail addresses

- Status: accepted (all of it live since 2026-12-21)
- Date: 2026-12-18
- Builds on: 0010, 0013

## Context
Drake registered `frihetsplan.se` and added it to Cloudflare on 2026-12-18, and asked for
mail addresses on it and a way for visitors to send suggestions. Two outside reviews had
asked for the same things: a domain of its own, and a working way to report an error in a
calculation ("financial calculation errors are exactly the kind of feedback you want").

## Decision
- **The site moves to `frihetsplan.se`**, with `www` pointing to the same place. Both are
  attached to the Cloudflare Pages project. `frihetsplan.pages.dev` keeps working.
- **Contact is a form on `/kontakt/`**, not only an address. A message has a kind (an error,
  a suggestion, a question, "tell me when Plus opens", other), a text, and an address only if
  the sender wants an answer. No account is needed.
- **Messages are stored in the database** (`meddelanden`), so the form works before any mail
  is set up. Anyone may add a row; nobody can read rows through the Data API, not even their
  own; the owner reads them in the Supabase dashboard. At most 300 a day are accepted, and
  rows older than a year are deleted when a new one arrives.
- **"Tell me when Plus opens" is a kind of message**, not a waiting list of its own (ADR 0011
  stands): the address is used once, for that.
- **Mail addresses are forwarded, not hosted.** Cloudflare Email Routing forwards
  `kontakt@`, `contact@`, `admin@`, `support@`, `hej@`, `dataskydd@`, `security@`, `abuse@`
  and `postmaster@` to Drake's own inbox, with a catch-all for the rest. An address is shown
  on the site only when mail to it is known to arrive (`KONTAKTADRESS` in
  `apps/web/lib/kontakt.ts`).
- **Mail from the site** (sign-in codes, later reminders) should be sent from an address on
  the domain. That needs the domain authenticated with Brevo (DKIM and SPF records) and the
  sender changed in the Supabase dashboard.

## Set up on 2026-12-21
Done through Drake's signed-in dashboards, not from the repository, so it is written down
here.

- **DNS (Cloudflare zone `frihetsplan.se`).** The six A records imported from the registrar
  (`@`, `www` and `*`, to 194.9.94.85 and 194.9.94.86, its parking page) were removed. Added:
  proxied CNAME `@` and `www` to `frihetsplan.pages.dev`; the mail routing records Cloudflare
  adds itself (three MX and an SPF TXT); for Brevo a TXT `brevo-code:…`, CNAME
  `brevo1._domainkey` and `brevo2._domainkey`, and TXT `_dmarc` with `p=none` and reports to
  Brevo.
- **A redirect rule**: `www.frihetsplan.se` to `frihetsplan.se`, 301, path and query kept.
- **Email Routing**: `kontakt@`, `contact@`, `admin@`, `support@`, `hej@`, `dataskydd@`,
  `security@`, `abuse@`, `postmaster@`, `noreply@` and a catch-all, all forwarded to the
  inbox that was already a verified destination in the account.
- **Brevo**: the domain is authenticated and `noreply@frihetsplan.se` is a verified sender.
- **Supabase auth**: site URL `https://frihetsplan.se`; allowed return addresses for the
  domain, `www` and `pages.dev`; mail is sent from `noreply@frihetsplan.se`. The function
  secret `SAJT_URL` is set to the domain.
- **Checked**: both addresses serve the site; a sign-up for a test address on the domain was
  sent by Brevo, delivered to the domain, forwarded and opened; the test account was deleted.
- **On the site**: every page names its `frihetsplan.se` address as canonical, and
  `kontakt@frihetsplan.se` is shown on `/kontakt/`.

## Not done
- **Search engines.** The site still asks not to be indexed (`robots` in the layout and
  `X-Robots-Tag` in `_headers`). Lifting that is the launch decision, and it is Drake's.
- **Answering from the domain.** Mail arrives in the personal inbox; a reply from there comes
  from the personal address unless "send as" is set up in that inbox.
- **A notice when a contact-form message arrives.** Until then the table has to be looked at.
- **A stricter DMARC policy** (`quarantine` or `reject`) once sending has been seen to work
  for a few weeks.

## Alternatives considered
- **Only a mail address on the site.** Simpler, but it does not work until mail does, it
  invites spam, and it tells us nothing about which page an error report is about.
- **A form that sends mail directly.** Needs a mail key in a function before anything works.
- **A third-party form service.** Another processor of personal data and another script, for
  something a table does.

## Consequences
- A public table that anyone can write to. The daily cap, the length limits and column
  grants bound what abuse can do; there is no CAPTCHA, on purpose, and a hidden field that
  only programs fill in.
- `/integritet/` says what is stored when someone writes, and for how long.

## Changed 2026-12-22
With the accounts gone (ADR 0023) the site sends no mail. The mail provider's account is
closed and its DNS records (two DKIM names and a verification record) are removed. The DMARC
record now says `p=reject` with strict alignment, since nothing sends as the domain. Incoming
mail is still forwarded by Cloudflare Email Routing. The contact form is replaced by the
address kontakt@frihetsplan.se on the contact page.
