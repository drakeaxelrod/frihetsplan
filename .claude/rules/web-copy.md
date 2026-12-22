---
paths:
  - "apps/web/**"
---

# Web app and copy

- All user-facing text is Swedish: plain, direct, du-form. No em dashes, no marketing tone.
- No financial logic in components. Call `packages/rules` or `packages/sim`.
- Never print a rate, threshold or age as literal text. Render it from the rules data so it
  updates with the year.
- Information, not advice: describe what a choice leads to under stated assumptions. No "du bör",
  no product or provider names as recommendations. See `docs/compliance.md`.
- Every result has a "Visa uträkningen" view built from the trace, and the standard disclaimer.
- Results are ranges with assumptions, not single promises.
- Accessible by default: keyboard usable, labelled inputs, readable on a phone.
- No third-party scripts or trackers without an ADR.
