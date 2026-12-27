<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.svg">
    <img src="docs/banner-light.svg" alt="vowlog: rules you type in chat stay rules" width="100%">
  </picture>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-2b50d8?style=flat-square" alt="MIT license">
  <img src="https://img.shields.io/badge/dependencies-0-218a56?style=flat-square" alt="No dependencies">
  <img src="https://img.shields.io/badge/node-20%2B-2b50d8?style=flat-square" alt="Node 20 or newer">
</p>

<p align="center"><a href="README.zh-CN.md">简体中文</a> · <a href="#install">Install</a> · <a href="#what-it-understands">What it understands</a> · <a href="#can-you-trust-it">Can you trust it?</a> · <a href="#limits">Limits</a></p>

"Don't touch `db/`." The agent agrees. Forty minutes and one compaction later, it edits `db/schema.sql`. `vowlog` hears the rule when you type it, and checks every tool call against it.

<p align="center"><img src="docs/demo.svg" alt="A session: the user says don't touch db/, and after a compaction the agent is stopped when it tries"></p>

You learn nothing new. Type the way you always do.

## Install

```sh
# Claude Code, typed as messages
/plugin marketplace add mturacode/vowlog
/plugin install vowlog@vowlog

# Codex
codex plugin marketplace add mturacode/vowlog
codex plugin add vowlog@vowlog
```

Codex asks you to trust a plugin's hooks before they run. Say yes, or nothing happens.

Try a sentence first, without installing:

```sh
npx github:mturacode/vowlog try "only change files in src/ and don't commit yet"
```

## What it understands

| You type | It stops |
|---|---|
| don't touch `db/` · leave `package-lock.json` alone | changes there, in any tool or shell command |
| only change files in `src/` | changes anywhere else in the project |
| just explain, don't change any code | every edit, until your next message |
| don't commit · never push to main | `git commit`, `git push`, and the GitHub tools that do the same |
| no new dependencies | `npm install x`, `pip install x`, a new line in `package.json` |
| don't create new files · don't delete anything | that |

English, 中文, Türkçe, 日本語 and 한국어.

**A rule it cannot check** ("don't change the login flow", "always answer in English") is remembered in your words and read to the agent again after every compaction.

**Subagents** get the rules too. Normally they never hear them.

**You take it back in plain words:** "you can edit db/ now", "ok, commit it". A rule that was only "for now" is over then. Any other rule comes back with your next message.

Or type one of these as a message. They cost no tokens, and the agent cannot use them:

```
vowlog                 the rules of this session
vowlog add never edit db/
vowlog drop 2
```

## Can you trust it?

A rule you never gave would be worse than a forgotten one. So I tested it on what people really type: **23,248 messages from 73 public repositories** that share their agent history.

- I wrote the rules with the first 33 repositories. Then I ran it once on 40 it had never seen: 54 rules found, 49 of them right. The five wrong ones are fixed and are tests now.
- After the fixes I read all 78 rules it finds in both sets. I found no wrong one left, but it has now seen those messages, so expect a little worse on yours.
- It misses more than it invents. "Don't modify anything outside the PostCard component" names no file, so it can only be remembered.
- In the real Codex CLI, with a stand-in model, the rules came back after every compaction, and writes to `db/` were stopped.

That test also showed what people ask for most: *don't change my code, just explain.*

## Limits

- It is a seat belt, not a lock. A script that writes to `db/` from inside looks like any other script.
- Rules last for one session. For rules that always hold, use `CLAUDE.md` or `AGENTS.md`.
- "Only if" and "unless" are beyond it. Such rules are only remembered.
- Tested live with Codex 0.180. The Claude Code hooks are tested with recorded inputs, not in a live session.
- Rules are kept in `~/.local/state/vowlog` for 60 days. Nothing leaves your machine. `VOWLOG_OFF=1` switches it off.

MIT
