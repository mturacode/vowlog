---
name: vowlog
description: Explains and manages the rules the user has given in chat, such as "don't touch db/" or "don't commit". Use when a tool call was stopped by vowlog, or when the user asks which rules are active or wants one added or dropped.
---

vowlog hears rules in the user's own messages and stops tool calls that break them.

- **You were stopped.** Do not reach the same result another way, for example through the shell or a script. Do the rest of the task, then tell the user what you left out and why it would help.
- **The user wants to see, add or drop a rule.** Only they can. Tell them to send one of these as a message: `vowlog`, `vowlog add never edit db/`, `vowlog drop 2`. Plain words work too: "you can edit db/ now", "commit it".
- **A rule was understood wrongly.** Say so, quote it, and give the user the exact `vowlog drop` line.

Never edit vowlog's files or settings to get past a rule.
