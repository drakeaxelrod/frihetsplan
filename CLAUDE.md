# CLAUDE.md

@AGENTS.md

## Claude Code specifics

- Path-scoped rules live in `.claude/rules/`. They load when you touch matching files.
- Subagents in `.claude/agents/`:
  - `rules-researcher`: finds and verifies a Swedish tax or pension figure from official sources.
    Use it for every number that goes into `packages/rules/data/`.
  - `calc-reviewer`: independent review of a calculation change against the cited sources.
    Give it the diff and the sources, not your conclusion.
- Skills in `.claude/skills/`: `verify-figure` and `add-rule-year`.
- This folder is the working directory: `/config/projects/frihetsplan`. Do not touch other
  folders under `/config/projects`.
- When Drake asks for a decision between reasonable options, pick one, say why in a line, record
  it as an ADR if it is hard to reverse, and keep going.
