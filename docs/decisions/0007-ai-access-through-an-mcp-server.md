# 0007: AI access for subscribers through an MCP server

- Status: proposed (needs the Phase 5 legal review before launch)
- Date: 2026-12-14

## Context
Many of the people this product is for already ask an AI assistant about their finances.
Assistants are fluent but unreliable on Swedish tax and pension figures, which change yearly
and are easy to get wrong from memory. The rules engine is exactly what they lack: verified,
dated figures and calculations with a trace. The Model Context Protocol (MCP) lets a user
connect a service to their own assistant as a set of tools.

Two things pull the other way. ADR 0004 says no server computes with a user's figures. And
"information, not advice" is harder to hold when a language model is doing the talking.

## Decision
Offer subscribers a remote MCP server that exposes the engine as tools for their own
assistant. Included in the subscription.

- **Tools calculate and cite; they do not recommend.** For example: tax on an ISK for a year,
  income tax for a year, a projection of the bridge, look up a figure with its source, what
  changed in the rules this year. Every result carries the income year, the trace, the sources
  and the standard disclaimer. No tool returns a ranking, a "best" option or a product.
- **Same code, same answers.** The server calls `@frihetsplan/rules` and `@frihetsplan/sim`
  and nothing else, so the assistant gets the numbers the website shows.
- **An explicit, opt-in exception to ADR 0004.** A user who connects the server chooses to send
  figures to it. The server is stateless for calculations: inputs are not stored and not
  logged. Reading a saved plan is a separate permission the user grants.
- **Access** is tied to the subscription (OAuth sign-in), with rate limits.
- **No assistant of our own for now.** A chat on the website would mean sending users'
  finances to a model provider and publishing generated text under our name, where a model
  drifting into advice is our responsibility. Revisit after the legal review; if it is ever
  built, it explains traces and nothing else.

## Alternatives considered
- A local MCP server the user runs on their own computer: keeps figures on the device, but is
  hard to install for most users and cannot be tied to a subscription. May be offered later
  for technical users.
- A public API only: useful for developers, but most subscribers cannot use an API directly;
  an MCP server reaches them through tools they already have.
- Our own chatbot: see above.

## Consequences
- A feature competitors with closed calculators do not have, built from code that already
  exists; the server itself is thin.
- What the user's assistant says with our numbers is outside our control. The tool
  descriptions and every result say that this is calculation, not advice. The lawyer reviews
  whether that is enough before launch.
- Needs accounts and subscriptions first, so it comes after Phase 5.
- The server must be watched for cost and abuse like any authenticated API.
