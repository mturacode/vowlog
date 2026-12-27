import { readFileSync } from 'node:fs';
import { hook } from './hook.js';
import { find } from './rules.js';
import { names } from './guard.js';
import { books, list, meaning } from './book.js';

const HELP = `vowlog - rules you type in chat stay rules

  vowlog               the rules of your recent sessions
  vowlog try "..."     what it would make of a sentence

In Claude Code or Codex, type these as a message:
  vowlog               the rules of this session
  vowlog add ...       add one by hand
  vowlog drop 2        forget one ("drop all" for every rule)`;
export function main(argv, env = process.env, out = (s) => process.stdout.write(`${s}\n`)) {
  const [cmd, ...a] = argv;
  if (cmd === 'hook') { try { const r = hook(JSON.parse(readFileSync(0, 'utf8')), { env }); if (r) out(JSON.stringify(r)); } catch {} return 0; }
  if (cmd === 'try') { if (!a.length) { out(HELP); return 2; } const r = find(a.join(' '), { known: names(process.cwd()) }); out(r.length ? r.map((x) => (x.kind === 'note' ? `remembered: "${x.said}"` : `enforced: ${meaning(x)}`)).join('\n') : 'Not a rule.'); return 0; }
  if (cmd === undefined) { const b = books(env).filter((x) => x.rules.length).slice(0, 5); out(b.length ? b.map((x) => `${new Date(x.at).toISOString().slice(0, 16).replace('T', ' ')}  ${x.rules[0].cwd ?? ''}\n${list(x)}`).join('\n\n') : 'No rules yet. Type one in your next session, like "don\'t touch db/".'); return 0; }
  out(HELP); return cmd === 'help' || cmd === '--help' || cmd === '-h' ? 0 : 2;
}
