import { mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { find, lifted } from './rules.js';

export const home = (env = process.env) => env.VOWLOG_HOME ?? join(env.XDG_STATE_HOME ?? join(homedir(), '.local', 'state'), 'vowlog');
const file = (env, id) => join(home(env), `${createHash('sha256').update(String(id)).digest('hex').slice(0, 16)}.json`);
export function open(env, id) { try { const b = JSON.parse(readFileSync(file(env, id), 'utf8')); if (Array.isArray(b.rules)) return b; } catch {} return { id, rules: [], next: 1, stopped: 0 }; }
export function save(env, b, now = Date.now()) {
  mkdirSync(home(env), { recursive: true, mode: 0o700 }); const f = file(env, b.id), t = `${f}.${process.pid}`; writeFileSync(t, JSON.stringify({ ...b, at: now }, null, 1), { mode: 0o600 }); renameSync(t, f);
  for (const x of readdirSync(home(env))) { const p = join(home(env), x); try { if (now - statSync(p).mtimeMs > 60 * 864e5) unlinkSync(p); } catch {} }
}
export function books(env) { try { return readdirSync(home(env)).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(join(home(env), f), 'utf8'))).sort((a, b) => b.at - a.at); } catch { return []; } }

export const meaning = (r) => ({ keep: `do not change ${r.paths?.join(', ')}`, only: `change only ${r.paths?.join(', ')}`, commit: 'do not commit', push: `do not push${r.branch ? ` to ${r.branch}` : ''}`, deps: 'add no dependencies', files: 'create no new files', delete: 'delete no files', freeze: 'change nothing, for this request', note: null })[r.kind];
const FOR_NOW = /\b(?:yet|for now|for the moment|until)\b|先|暂时|暫時|(?:^|\s)(?:hen[üu]z|daha|[şs]imdilik)(?=\s|$)|まだ|아직/iu;

/** Takes one message from the person into the book. Returns what changed. */
export function hear(b, text, { known, cwd } = {}) {
  const found = find(text, { known }), free = lifted(text, { known }), added = [], gone = [];
  // "Just explain, don't change anything" is about one request. The next message ends it.
  b.rules = b.rules.filter((r) => { if (r.kind === 'freeze' && !/\buntil\b/i.test(r.said)) return false; r.paused = false; return true; });
  for (const r of [...b.rules]) {
    const path = r.paths && (r.kind === 'keep' || r.kind === 'only') && free.paths.some((p) => r.paths.includes(p) || r.paths.includes(`${p}/`)); if (!free.kinds.has(r.kind) && !path) continue;
    // "Commit it now" allows this once. A rule that was only "for now" is over.
    if (path || FOR_NOW.test(r.said)) { b.rules.splice(b.rules.indexOf(r), 1); gone.push(r); } else { r.paused = true; gone.push(r); }
  }
  for (const f of found) {
    const same = (r) => r.kind === f.kind && (r.kind === 'note' ? r.said === f.said : r.branch === f.branch && JSON.stringify(r.paths) === JSON.stringify(f.paths)); if (b.rules.some(same)) continue;
    if (f.kind === 'only') b.rules = b.rules.filter((r) => r.kind !== 'only'); // The newer fence replaces the older one.
    const r = { id: b.next++, ...f, cwd }; b.rules.push(r); added.push(r);
  }
  const notes = b.rules.filter((r) => r.kind === 'note'); if (notes.length > 15) { const old = new Set(notes.slice(0, -15)); b.rules = b.rules.filter((r) => !old.has(r)); }
  return { added, gone, changed: added.length + gone.length > 0 };
}

export function list(b) {
  if (!b.rules.length) return 'No rules in this session.';
  return b.rules.map((r) => `${String(r.id).padStart(3)}  ${r.kind === 'note' ? 'remembered' : r.paused ? 'allowed now' : 'enforced  '}  ${meaning(r) ? `${meaning(r)}  ` : ''}"${r.said}"`).join('\n') + (b.stopped ? `\n\nStopped the agent ${b.stopped} time${b.stopped === 1 ? '' : 's'}.` : '');
}
/** For the agent: the person's own words, never a paraphrase alone. */
export const brief = (rules) => rules.filter((r) => !r.paused).map((r) => `- "${r.said}"${meaning(r) ? ` (enforced: ${meaning(r)})` : ''}`).join('\n');
