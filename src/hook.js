import { broken, names } from './guard.js';
import { brief, hear, list, meaning, open, save } from './book.js';

const CMD = /^\s*[/$]?vowlog(?::vowlog)?\b\s*(list|drop|add|help)?\s*([\s\S]*)$/i;
/** "vowlog drop 2", typed as a message. Answered by the hook, so it costs no tokens and the agent cannot use it. */
function order(b, verb, rest) {
  if (verb === 'drop') { if (/^all\b/i.test(rest)) { b.rules = []; return 'All rules dropped.'; } const ids = (rest.match(/\d+/g) ?? []).map(Number), hit = b.rules.filter((r) => ids.includes(r.id)); if (!hit.length) return `Which one?\n${list(b)}`; b.rules = b.rules.filter((r) => !hit.includes(r)); return `Dropped: ${hit.map((r) => `"${r.said}"`).join(', ')}`; }
  if (verb === 'add') { const t = rest.trim(); if (!t) return 'vowlog add <rule>'; return null; }
  if (verb === 'help') return 'Type a rule the way you always do. vowlog keeps it.\n\nvowlog            show the rules of this session\nvowlog add ...    add one by hand\nvowlog drop 2     forget one ("drop all" for every rule)';
  return list(b);
}

export function hook(i, { env = process.env, now = Date.now() } = {}) {
  if (env.VOWLOG_OFF || !i.session_id) return null;
  const name = i.hook_event_name, cwd = i.cwd ?? process.cwd(), b = open(env, i.session_id), say = (o) => ({ hookSpecificOutput: { hookEventName: name, ...o } });
  if (name === 'UserPromptSubmit') {
    const m = CMD.exec(i.prompt ?? ''), known = names(cwd);
    if (m && (m[1] || !m[2].trim())) {
      let text = order(b, m[1]?.toLowerCase(), m[2]); if (text === null) { const r = hear(b, m[2], { known, cwd }); if (!r.added.length) { b.rules.push({ id: b.next++, kind: 'note', said: m[2].trim().slice(0, 300), cwd }); text = 'Remembered. I cannot check this one, so it will be read to the agent again after every compaction.'; } else text = `Enforced: ${r.added.map((x) => meaning(x) ?? x.said).join(', ')}`; }
      save(env, b, now); return { decision: 'block', reason: text };
    }
    const before = JSON.stringify(b.rules), { added, gone } = hear(b, i.prompt ?? '', { known, cwd }); if (JSON.stringify(b.rules) !== before) save(env, b, now);
    const hard = added.filter((r) => r.kind !== 'note'), lines = [...hard.map((r) => `${r.id}. ${meaning(r)}`), ...gone.map((r) => `${r.id}. ${r.paused ? 'allowed this once' : 'lifted'}: ${meaning(r) ?? r.said}`)];
    return lines.length ? { systemMessage: `vowlog\n${lines.join('\n')}` } : null;
  }
  if (!b.rules.length) return null;
  if (name === 'SessionStart' || name === 'SubagentStart') { const t = brief(name === 'SessionStart' ? b.rules : b.rules.filter((r) => r.kind !== 'note' || r.said.length < 160)); return t ? say({ additionalContext: `Rules the user gave earlier in this session, in their own words. They still hold${name === 'SubagentStart' ? ' for you too' : ' after the conversation was shortened'}:\n${t}` }) : null; }
  if (name === 'PreToolUse') {
    const x = broken(b.rules, i.tool_name, i.tool_input ?? {}, cwd); if (!x) return null;
    b.stopped = (b.stopped ?? 0) + 1; save(env, b, now);
    return say({ permissionDecision: 'deny', permissionDecisionReason: `vowlog: the user said "${x.rule.said}". This call would ${x.does}. Do not look for another way to do the same thing. Go on without it, or tell the user why it is needed and let them decide. (rule ${x.rule.id})` });
  }
  return null;
}
