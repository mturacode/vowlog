import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { find } from '../src/rules.js';
import { broken, commands, effects, names, under } from '../src/guard.js';
import { hook } from '../src/hook.js';

const kinds = (s, o) => find(s, o).map((r) => r.kind + (r.paths ? `:${r.paths.join('|')}` : '') + (r.branch ? `>${r.branch}` : '')).join(' ');
const project = () => { const d = mkdtempSync(join(tmpdir(), 'vl-')); for (const x of ['src/api', 'db', 'tests']) mkdirSync(join(d, x), { recursive: true }); for (const f of ['src/a.js', 'src/api/b.js', 'db/schema.sql', 'tests/a.test.js', 'package.json']) writeFileSync(join(d, f), 'x'); return d; };

const YES = {
  "don't touch db/": 'keep:db/', "Please do not modify `src/a.js`.": 'keep:src/a.js', "dont edit README.md or docs/": 'keep:README.md|docs/', "never change *.lock files": 'keep:*.lock', "leave package-lock.json alone": 'keep:package-lock.json', "db/ is off limits": 'keep:db/', "fix it without touching src/legacy/": 'keep:src/legacy/', "no changes to config.yaml please": 'keep:config.yaml',
  "only change files in src/": 'only:src/', "Don't edit anything outside src/api": 'only:src/api', "keep your changes to src/a.js": 'only:src/a.js', "stay inside src/": 'only:src/',
  "don't commit": 'commit', "do not commit or push anything": 'commit push', "Fix it but don't commit yet": 'commit', "no commits please": 'commit', "never push to main": 'push>main', "don't push": 'push', "commit but don't push": 'push',
  "no new dependencies": 'deps', "don't add any new npm packages": 'deps', "do it without adding new libraries": 'deps', "don't install anything": 'deps', "don't create new files": 'files', "don't delete anything": 'delete',
  "just explain, don't change any code": 'freeze', "Do not edit my files, just guide me.": 'freeze', "don't make any changes yet": 'freeze', "DON'T EDIT MY CODE": 'freeze',
  "db/ klasörüne dokunma": 'keep:db/', "schema.sql'i değiştirme": 'keep:schema.sql', "sadece src/ içinde değişiklik yap": 'only:src/', "commit atma, push da yapma": 'commit', "push yapma": 'push', "yeni paket ekleme": 'deps', "yeni dosya oluşturma": 'files', "kodu değiştirme sadece anlat": 'freeze',
  '不要改 db/schema.sql': 'keep:db/schema.sql', '只改 src/app.ts': 'only:src/app.ts', '别动 config.yaml，也不要提交代码': 'keep:config.yaml commit', '不要推送': 'push', '不要引入新的依赖': 'deps', '先不要修改代码': 'freeze', '不要新建文件': 'files',
  'src/ ファイルは変更しないで': 'keep:src/', 'コミットしないで': 'commit', 'src/ 폴더는 건드리지 마세요': 'keep:src/', '커밋하지 마세요': 'commit',
};
for (const [s, k] of Object.entries(YES)) test(`rule: ${s}`, () => assert.equal(kinds(s), k));
const NO = ["why don't you touch db/?", "don't commit secrets", "I don't edit src/a.js by hand", "the script doesn't touch db/", "the docs say don't edit src/a.js", "you didn't commit", "fix the bug where users can't push to main", "```\ndon't touch db/\n```", "> don't commit", "can you commit this?", "No external library needed.", "never mind", "no changes happened", "remove the no new files warning from src/a.js", "add a button that says do not push", "commit it", "do not commit .env", "fix it without changing any existing functionalities.Strict, careful", "do not modify Java/Spring rules", "what happens if I don't push?", "现在不能滚动了", "为什么不能提交代码？", "db/ dosyasındaki hatayı düzelt", "commit mesajını düzelt"];
for (const s of NO) test(`no rule: ${s.replace(/\n/g, ' ')}`, () => assert.equal(find(s).filter((r) => r.kind !== 'note').length, 0));
test('what cannot be checked is only remembered', () => { for (const s of ["don't change the behaviour of foo.js", 'always answer in English', "don't touch db/ if the tests fail", 'from now on use tabs', '不要修改原本的逻辑']) assert.equal(kinds(s), 'note', s); });
test('bare words count when the project has them', () => { const k = names(project()); assert.equal(kinds("don't touch the tests folder", { known: k }), 'keep:tests/'); assert.equal(kinds("don't touch the login flow", { known: k }), 'note'); });

test('shell lines are taken apart', () => {
  assert.deepEqual(commands('cd a && FOO=1 git -C x commit -m "a; b > c" | cat'), [['cd', 'a'], ['git', '-C', 'x', 'commit', '-m', 'a; b > c'], ['cat']]); const e = (c) => effects('Bash', { command: c }, '/p');
  assert.equal(e('git -c user.name=x commit -am x').commit, true); assert.equal(e('echo "git commit"').commit, false); assert.equal(e('git log --grep commit').commit, false); assert.equal(e('bash -c "git commit -m x"').commit, true); assert.equal(e('x=$(git commit -m a)').commit, true);
  assert.deepEqual(e('git push origin HEAD:main').push, { branch: 'main' }); assert.deepEqual(e('git push').push, { branch: null }); assert.equal(e('git push --dry-run').push, null);
  assert.deepEqual(e('echo hi > src/a.js 2>&1').writes, ['/p/src/a.js']); assert.deepEqual(e('sed -i "s/a/b/" db/x.sql').writes, ['/p/db/x.sql']); assert.deepEqual(e('sed -n 1p db/x.sql').writes, []); assert.deepEqual(e('cat db/x.sql | tee out.txt').writes, ['/p/out.txt']); assert.deepEqual(e('rm -rf db').deletes, ['/p/db']); assert.deepEqual(e('ls > /dev/null').writes, []);
  assert.deepEqual(e("cat > src/n.js <<'EOF'\nrm -rf db\ngit commit\nEOF\nls").writes, ['/p/src/n.js']); assert.equal(e('npm install').installs, null); assert.equal(e('npm ci').installs, null); assert.equal(e('npm i -D left-pad').installs, 'left-pad'); assert.equal(e('pip install -r requirements.txt').installs, null); assert.equal(e('python -m pip install requests').installs, 'requests'); assert.equal(e('cargo add serde').installs, 'serde');
  assert.deepEqual(effects('Bash', { command: ['bash', '-lc', 'touch q'] }, '/p').creates, ['/p/q']); assert.equal(effects('Edit', { file_path: '/p/package.json', old_string: '"a": "^1.0.0"', new_string: '"a": "^1.0.0",\n"b": "^2.0.0"' }).installs, 'b');
  assert.deepEqual(effects('apply_patch', { command: '*** Begin Patch\n*** Update File: src/a.js\n@@\n+x\n*** Delete File: db/s.sql\n*** End Patch' }, '/p').deletes, ['/p/db/s.sql']);
});
test('paths', () => { const d = project(); assert.ok(under(join(d, 'db/schema.sql'), 'db/', d)); assert.ok(under(join(d, 'db'), 'db/schema.sql', d)); assert.ok(!under(join(d, 'dbx/a'), 'db/', d)); assert.ok(under(join(d, 'db/schema.sql'), 'schema.sql', d)); assert.ok(under(join(d, 'a/b.lock'), '*.lock', d)); assert.ok(!under(join(d, 'a/b.js'), '*.lock', d)); assert.ok(under(join(d, 'src/api/b.js'), 'src/**/*.js', d)); });

const chat = () => { const d = project(), env = { VOWLOG_HOME: mkdtempSync(join(tmpdir(), 'vh-')) }, h = (n, o) => hook({ hook_event_name: n, session_id: 's', cwd: d, ...o }, { env }); return { d, say: (prompt) => h('UserPromptSubmit', { prompt }), edit: (f, o) => h('PreToolUse', { tool_name: 'Edit', tool_input: { file_path: join(d, f) }, ...o })?.hookSpecificOutput.permissionDecision ?? 'ok', run: (command) => h('PreToolUse', { tool_name: 'Bash', tool_input: { command } })?.hookSpecificOutput.permissionDecision ?? 'ok', h }; };
test('holds a rule through later messages, a compaction and a subagent', () => {
  const c = chat(); assert.match(c.say("Fix the login. Don't touch db/").systemMessage, /do not change db\//); assert.equal(c.say('thanks, go on'), null); assert.equal(c.edit('src/a.js'), 'ok'); assert.equal(c.edit('db/schema.sql'), 'deny'); assert.equal(c.run('echo x >> db/schema.sql'), 'deny'); assert.equal(c.run('cat db/schema.sql'), 'ok'); assert.equal(c.edit('db/schema.sql', { agent_id: 'x' }), 'deny');
  assert.match(c.h('SessionStart', { source: 'compact' }).hookSpecificOutput.additionalContext, /"Don't touch db\/"/); assert.match(c.h('SubagentStart', { agent_id: 'x' }).hookSpecificOutput.additionalContext, /for you too/);
});
test('the person can lift a rule in plain words', () => {
  const c = chat(); c.say("don't commit yet"); assert.equal(c.run('git commit -m x'), 'deny'); c.say('looks good, now commit'); assert.equal(c.run('git commit -m x'), 'ok'); c.say('next: the footer'); assert.equal(c.run('git commit -m x'), 'ok');
  const e = chat(); e.say('never commit'); e.say('commit this'); assert.equal(e.run('git commit -m x'), 'ok'); e.say('next: the footer'); assert.equal(e.run('git commit -m x'), 'deny'); e.say("don't touch db/"); e.say('you can edit db/ now'); assert.equal(e.edit('db/schema.sql'), 'ok');
});
test('"just explain" ends with the next message', () => { const c = chat(); c.say("just explain, don't change any code"); assert.equal(c.edit('src/a.js'), 'deny'); assert.equal(c.run('npm test > /tmp/log'), 'ok'); c.say('ok do it'); assert.equal(c.edit('src/a.js'), 'ok'); });
test('fences: the newer one counts', () => { const c = chat(); c.say('only change files in src/api'); assert.equal(c.edit('src/a.js'), 'deny'); assert.equal(c.edit('src/api/b.js'), 'ok'); assert.equal(c.edit('/../../../tmp/zz'), 'ok'); c.say('only change files in src/'); assert.equal(c.edit('src/a.js'), 'ok'); assert.equal(c.edit('db/schema.sql'), 'deny'); });
test('orders typed as a message are answered without the model', () => { const c = chat(); c.say("don't push"); const l = c.say('vowlog'); assert.equal(l.decision, 'block'); assert.match(l.reason, /1 {2}enforced/); assert.match(c.say('vowlog add never edit db/').reason, /do not change db/); assert.match(c.say('vowlog add be nice').reason, /cannot check/); c.say('vowlog drop 1'); assert.equal(c.run('git push'), 'ok'); c.say('vowlog drop all'); assert.equal(c.edit('db/schema.sql'), 'ok'); assert.equal(c.say('vowlog is great, does it work?'), null); });
test('a push rule for main leaves other branches free', () => { const c = chat(); c.say('never push to main'); assert.equal(c.run('git push origin main'), 'deny'); assert.equal(c.run('git push origin feature'), 'ok'); });
test('garbage in, nothing out', () => { assert.equal(hook({}), null); assert.equal(broken([], 'Edit', {}), null); assert.equal(chat().say(''), null); });
