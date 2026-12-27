import { existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { basename, isAbsolute, join, relative, resolve } from 'node:path';
import { homedir } from 'node:os';

/** Splits a shell line into commands and words. Quotes and here-documents are kept out of the way. */
export function commands(line) {
  const src = String(line).replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g, '$3'), out = [[]]; let w = '', has = false, q = '';
  const word = () => { if (has) out.at(-1).push(w); w = ''; has = false; }, cut = () => { word(); if (out.at(-1).length) out.push([]); };
  for (let i = 0; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (q) { if (c === q) q = ''; else if (c === '\\' && q === '"') w += src[++i] ?? ''; else w += c; continue; }
    if (c === "'" || c === '"') { q = c; has = true; continue; } if (c === '\\') { if (n === '\n') i++; else { w += n ?? ''; has = true; i++; } continue; }
    if (c === '>' ) { if (/^\d$|^&$/.test(w)) { w = ''; has = false; } word(); if (n === '&') { i += 2; continue; } if (n === '>' || n === '|') i++; out.at(-1).push('>'); continue; }
    if (c === '&' && n === '>') continue;
    if (';|&\n()`'.includes(c) || (c === '$' && n === '(')) { if (c === '$') i++; cut(); continue; }
    if (/\s/.test(c)) { word(); continue; } w += c; has = true;
  }
  cut(); return out.filter((x) => x.length).map((x) => { let k = 0; while (/^(?:[A-Za-z_]\w*=.*|sudo|time|env|command|exec|nohup|then|do|else|if|!|\{|rtk)$/s.test(x[k] ?? '')) k++; if (x[k] === 'timeout') k += 2; if (x[k] === 'xargs') { k++; while (x[k]?.startsWith('-')) k++; } return x.slice(k); }).filter((x) => x.length);
}
const plain = (a) => a.filter((x) => !x.startsWith('-'));
const PATCH = /^\*\*\* (Add|Update|Delete) File: (.+)$|^\*\*\* Move to: (.+)$/gm;

/** What a tool call would do: which files it changes, creates or deletes, and whether it commits, pushes or installs. */
export function effects(tool, input = {}, cwd = process.cwd()) {
  const e = { writes: [], creates: [], deletes: [], commit: false, push: null, installs: null }, abs = (p) => { p = String(p).replace(/^~(?=\/|$)/, homedir()); return isAbsolute(p) ? resolve(p) : resolve(cwd, p); };
  const write = (p) => { if (!p || /^\/dev\/|^&?\d$/.test(p)) return; const a = abs(p); e.writes.push(a); if (!existsSync(a)) e.creates.push(a); }, gone = (p) => { const a = abs(p); e.writes.push(a); e.deletes.push(a); };
  const patch = (t) => { for (const m of t.matchAll(PATCH)) { if (m[3]) write(m[3].trim()); else if (m[1] === 'Delete') gone(m[2].trim()); else write(m[2].trim()); } };
  const name = String(tool ?? '');
  if (/^mcp__/.test(name)) { if (/push_files|create_or_update_file/.test(name)) { e.commit = true; e.push = { branch: input.branch ?? null }; } else if (/commit$/.test(name)) e.commit = true; else if (/(?:write_file|edit_file|create_file|edit_block|write_text_file)$/.test(name)) write(input.path ?? input.file_path); else if (/move_file$/.test(name)) { gone(input.source); write(input.destination); } return e; }
  if (/^(?:Edit|MultiEdit|Write|NotebookEdit)$/.test(name)) {
    const f = input.file_path ?? input.notebook_path; write(f);
    if (/(?:^|\/)package\.json$/.test(f ?? '')) { const deps = (t) => (String(t ?? '').match(/"[@\w./-]+"\s*:\s*"(?:[\^~>=<]|\d+\.|latest|workspace:|git|https?:)/g) ?? []).map((x) => x.split('"')[1]), pairs = input.edits ?? [input], old = new Set(pairs.flatMap((x) => deps(x.old_string))), add = pairs.flatMap((x) => deps(x.new_string)).filter((d) => !old.has(d) && d !== 'version' && d !== 'node'); if (add.length) e.installs = add.join(', '); }
    return e;
  }
  const line = input.command ?? input.cmd ?? input.input; if (line === undefined) return e; const text = Array.isArray(line) ? (/^-\w*c$/.test(line[1] ?? '') ? line[2] : line.join(' ')) : String(line);
  if (text.includes('*** Begin Patch')) { patch(text); if (/^\s*\*\*\* Begin Patch/.test(text) || name === 'apply_patch') return e; }
  for (const c of commands(text)) {
    for (let i = 0; i < c.length; i++) if (c[i] === '>') { write(c[i + 1]); c.splice(i, 2); i--; }
    const cmd = basename(c[0] ?? ''), a = c.slice(1), p = plain(a);
    if (/^(?:ba|z|da)?sh$/.test(cmd) && /^-\w*c$/.test(a[0] ?? '')) { const x = effects('Bash', { command: a[1] }, cwd); for (const k of ['writes', 'creates', 'deletes']) e[k].push(...x[k]); e.commit ||= x.commit; e.push ??= x.push; e.installs ??= x.installs; }
    else if (cmd === 'git') {
      let k = 0; while (a[k]?.startsWith('-')) k += /^(?:-C|-c|--git-dir|--work-tree)$/.test(a[k]) ? 2 : 1; const sub = a[k], r = a.slice(k + 1);
      if (/^(?:commit|commit-tree)$/.test(sub) && !r.includes('--dry-run')) e.commit = true; else if (/^(?:merge|cherry-pick|revert|am)$/.test(sub) && !r.some((x) => /^--(?:abort|quit|no-commit)$|^-n$/.test(x))) e.commit = true;
      else if (sub === 'push' && !r.includes('--dry-run') && !r.includes('-n')) { const s = plain(r)[1]; e.push = { branch: s ? s.split(':').at(-1).replace(/^\+|refs\/heads\//g, '') : null }; }
      else if (sub === 'rm') plain(r).forEach(gone); else if (sub === 'mv') { const m = plain(r); m.slice(0, -1).forEach(gone); write(m.at(-1)); }
      else if (sub === 'restore' || (sub === 'checkout' && r.includes('--'))) plain(sub === 'restore' ? r : r.slice(r.indexOf('--') + 1)).forEach(write);
      else if (sub === 'clean' && r.some((x) => /^-\w*f/.test(x))) gone('.');
    }
    else if (cmd === 'gh' && a[0] === 'pr' && a[1] === 'merge') e.push = { branch: null };
    else if (cmd === 'rm' || cmd === 'rmdir' || cmd === 'unlink' || cmd === 'trash') p.forEach(gone);
    else if (cmd === 'mv') { p.slice(0, -1).forEach(gone); write(p.at(-1)); if (p.length === 2) write(join(p[1], basename(p[0]))); }
    else if (cmd === 'cp' || cmd === 'install' || cmd === 'ln' || cmd === 'rsync') { const d = p.at(-1); if (p.length > 1) { if (existsSync(abs(d)) && p[0]) write(join(d, basename(p[0]))); write(d); } }
    else if (cmd === 'tee' || cmd === 'touch' || cmd === 'truncate') p.forEach(write);
    else if ((cmd === 'sed' || cmd === 'perl') && a.some((x) => /^-\w*i/.test(x) || x === '--in-place')) p.slice(a.some((x) => x === '-e' || x === '-f') ? 0 : 1).forEach(write);
    else if (cmd === 'find' && a.includes('-delete')) p.slice(0, 1).forEach(gone);
    else if (/^(?:npm|pnpm|yarn|bun)$/.test(cmd) && /^(?:i|install|add)$/.test(p[0] ?? '') && p.length > 1 && !a.includes('-g')) e.installs = p.slice(1).join(' ');
    else if (/^(?:pip3?|uv|poetry|pdm|cargo|go|gem|composer|dotnet|bundle)$/.test(cmd) || (/^python[\d.]*$/.test(cmd) && a[0] === '-m' && a[1] === 'pip')) { const r = /^python/.test(cmd) ? p.slice(1) : p[0] === 'pip' ? p.slice(1) : p; if (/^(?:install|add|get|require)$/.test(r[0] ?? '') && r.length > 1 && !a.includes('-r') && !/^\.$|^-e$/.test(r[1])) e.installs = r.slice(1).join(' '); }
  }
  return e;
}

/** Does the file fall under a path the person named? "db/" is that folder, "schema.sql" any file or folder of that name, "*.lock" a pattern. */
export function under(file, rule, cwd) {
  const r = String(rule).replace(/^@(?=[\w./])/, '').replace(/^\.\//, ''), rel = relative(cwd, file).split('\\').join('/');
  if (r.includes('*')) { const x = new RegExp(`^${r.replace(/\/$/, '/**').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/?/g, '\u0001').replace(/\*/g, '[^/]*').replace(/\u0001/g, '.*')}$`); return x.test(rel) || (!r.includes('/') && x.test(basename(file))); }
  const a = resolve(cwd, r.replace(/^~(?=\/)/, homedir())); if (file === a || file.startsWith(`${a}/`)) return true;
  // Removing the folder that holds it counts too.
  if (existsSync(a)) return a.startsWith(`${file}/`);
  const tail = r.replace(/\/$/, ''); return `/${rel}/`.includes(`/${tail}/`);
}
const inside = (f, cwd) => f === cwd || f.startsWith(`${cwd}/`), short = (f, cwd) => (inside(f, cwd) ? relative(cwd, f) || '.' : f);
const branchNow = (cwd) => { try { return execFileSync('git', ['symbolic-ref', '--short', 'HEAD'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 2000 }).trim(); } catch { return null; } };

/** The first rule this call would break, with what it would do. */
export function broken(rules, tool, input, cwd = process.cwd()) {
  if (!rules.some((r) => r.kind !== 'note' && !r.paused)) return null; const e = effects(tool, input, cwd), mine = e.writes.filter((f) => inside(f, cwd) && !/(?:^|\/)\.git\//.test(relative(cwd, f)));
  for (const r of rules) {
    if (r.paused) continue; let does = null;
    if (r.kind === 'commit' && e.commit) does = 'commit';
    else if (r.kind === 'push' && e.push && (!r.branch || (e.push.branch ?? branchNow(cwd)) === r.branch)) does = `push${r.branch ? ` to ${r.branch}` : ''}`;
    else if (r.kind === 'deps' && e.installs) does = `add ${e.installs}`;
    else if (r.kind === 'files') { const f = e.creates.find((x) => inside(x, cwd)); if (f) does = `create ${short(f, cwd)}`; }
    else if (r.kind === 'delete' && e.deletes.some((x) => inside(x, cwd))) does = `delete ${short(e.deletes.find((x) => inside(x, cwd)), cwd)}`;
    else if (r.kind === 'freeze' && mine.length) does = `change ${short(mine[0], cwd)}`;
    else if (r.kind === 'keep') { const f = e.writes.find((x) => r.paths.some((p) => under(x, p, cwd))); if (f) does = `change ${short(f, cwd)}`; }
    else if (r.kind === 'only') { const f = mine.find((x) => !r.paths.some((p) => under(x, p, cwd))); if (f) does = `change ${short(f, cwd)}`; }
    if (does) return { rule: r, does };
  }
  return null;
}

/** Names of files and folders near the top of the project, so "don't touch migrations" can be understood. */
export function names(cwd) {
  let m = null; const load = () => { m = new Map(); const go = (d, n) => { let l; try { l = readdirSync(d, { withFileTypes: true }); } catch { return; } for (const x of l) { if (m.size > 4000 || /^(?:node_modules|\.git|dist|build|vendor|target|\.venv)$/.test(x.name)) continue; const k = x.name.toLowerCase(), p = relative(cwd, join(d, x.name)); if (!m.has(k)) m.set(k, p + (x.isDirectory() ? '/' : '')); if (x.isDirectory() && n) go(join(d, x.name), n - 1); } }; go(cwd, 2); };
  return (w) => { const k = w.toLowerCase(); if (k.length < 3 || /^(?:this|that|them|these|those|code|file|files|anything|everything|only|the|any|all|other|tests? pass)$/.test(k)) return null; if (!m) load(); return m.get(k) ?? null; };
}
