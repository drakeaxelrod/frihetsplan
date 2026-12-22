# Rules data

One folder per income year (`2026/`, `2027/`, ...), each exporting sourced `Figure` entries,
registered in `index.ts`. A year may be registered before it is complete; the engine throws on
any figure that is missing.

Each year folder has a `README.md` with:

- the checklist of ids for that year, ticked off as each is verified;
- an "Unverified" section listing ids that could not be verified, with what was tried.

Rules: `docs/rules-engine.md`. Process: the `verify-figure` and `add-rule-year` skills.
