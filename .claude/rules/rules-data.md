---
paths:
  - "packages/rules/data/**"
---

# Editing rules data

- No figure from memory. Each entry needs `source.url` on an official domain, `source.readOn`
  (today's date when you fetched it) and `appliesTo`.
- Use the `rules-researcher` subagent or the `verify-figure` skill to get the number, then add
  a worked-example test in the same change.
- Never edit a past year to reflect a rule change. Add or change the new year instead.
- `value` is a decimal string exactly as the source states it, never a number literal.
- The folder year is the inkomstår the figure is used for (see `docs/rules-engine.md`).
- If you could not verify a figure, do not add it. List it under "Unverified" in the year's
  `README.md` and report it.
- Keep stable `id`s; traces and saved plans refer to them.
