'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const { installedSetup } = require('./helpers/stage4-fixture');
const { discover, status } = require('../plugins/emeth-discipline/lib/setup/inspect');

const read = file => fs.readFileSync(file, 'utf8');
const simplify = 'claude.skill.simplify';
const prompt = ['--host', 'codex', '--select', 'codex.prompt'];

test('all three hosts recognize the installed records policy and reject an unreviewed replacement', t => {
  const f = installedSetup(t, 'all');
  const hosts = ['codex', 'claude', 'antigravity'];
  const hooks = () => hosts.map(host => f.cli('inspect', '--host', host).hooks);
  assert.deepEqual(hooks(), [true, true, true]);
  for (const host of hosts) {
    fs.appendFileSync(path.join(f.packages[host], 'lib/work-records-policy.js'), '\n// unreviewed\n');
  }
  assert.deepEqual(hooks(), [false, false, false]);
});

for (const [host, id] of [['codex', 'codex.prompt'], ['claude', 'claude.agent'], ['antigravity', 'antigravity.agent']]) {
  test('B3 ' + host + ' requires the installed Rules runtime before planning and again at apply', t => {
    const f = installedSetup(t, host);
    const choice = ['--host', host, '--select', id];
    const approved = f.cli('plan', ...choice);
    assert.ok(approved.planDigest);
    const dependencies = ['lib/rules-runtime.js', 'lib/rules-state.js', 'lib/rules-prompt.js',
      'skills/architecture-memory/scripts/storage.js', 'skills/rules/SKILL.md'];
    if (host === 'codex') dependencies.push('skills/rules/codex-gpt-6.3-astra.md');
    for (const relative of dependencies) {
      const file = path.join(f.plugin, relative);
      const original = fs.readFileSync(file);
      fs.unlinkSync(file);
      const facts = f.cli('inspect', '--host', host);
      const plan = f.cli('plan', ...choice);
      assert.deepEqual([facts.supported, plan.status, Boolean(plan.planDigest)], [false, 'unsupported', false], relative);
      assert.equal(f.cli('apply', ...choice, '--expect', approved.planDigest).status, 'unsupported', relative);
      fs.writeFileSync(file, original);
    }
    assert.deepEqual(fs.readdirSync(f.paths.dir), []);
  });
}

test('P6 a broken installed Rules module prevents inspection eligibility, planning and previously approved apply', t => {
  const f = installedSetup(t);
  const original = read(f.config);
  const approved = f.cli('plan', ...prompt);
  assert.ok(approved.planDigest);
  for (const relative of ['lib/rules-runtime.js', 'lib/rules-state.js', 'hooks/run.js']) {
    const file = path.join(f.plugin, relative);
    const source = read(file);
    fs.writeFileSync(file, 'const broken = ;\n');
    const startup = spawnSync(process.execPath, [path.join(f.plugin, 'hooks/run.js')], {
      cwd: f.home, env: f.env, input: JSON.stringify({ hook_event_name: 'SessionStart', cwd: f.home }),
      encoding: 'utf8', windowsHide: true,
    });
    assert.equal(startup.status, 1);
    assert.doesNotMatch(startup.stdout, /# Rules/);
    const inspection = f.cli('inspect', '--host', 'codex');
    const plan = f.cli('plan', ...prompt);
    const applied = f.cli('apply', ...prompt, '--expect', approved.planDigest);
    assert.deepEqual([inspection.supported, plan.status, plan.planDigest, applied.status],
      [false, 'unsupported', undefined, 'unsupported'], relative);
    assert.equal(read(f.config), original);
    assert.deepEqual(fs.readdirSync(f.paths.dir), []);
    fs.writeFileSync(file, source);
  }
});

for (const [failure, source] of [
  ['throwing module', 'throw new Error("Rules unavailable");'],
  ['missing dependency', 'require("./missing-internal");'],
  ['missing exports', 'module.exports = {};'],
  ['throwing loader', 'exports.load = () => { throw Error("broken load"); }; exports.reload = () => "";'],
  ['empty startup', 'exports.load = exports.reload = () => "";'],
]) test('R2 inspect and plan reject a syntactically valid Rules runtime: ' + failure, t => {
  const f = installedSetup(t);
  const before = read(f.config);
  fs.writeFileSync(path.join(f.plugin, 'lib/rules-runtime.js'), source);
  const report = f.cli('inspect', '--host', 'codex');
  const plan = f.cli('plan', ...prompt);
  assert.deepEqual([report.supported, report.hooks, plan.status, plan.planDigest], [false, false, 'unsupported', undefined]);
  assert.equal(read(f.config), before);
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});

for (const file of ['lib/lite-fork-rules.js', 'lib/request-source.js']) {
  test('R2 Codex rejects a missing SubagentStart dependency: ' + file, t => {
    const f = installedSetup(t);
    fs.unlinkSync(path.join(f.plugin, file));
    const report = f.cli('inspect', '--host', 'codex');
    assert.equal(report.hooks, false);
    assert.equal(f.cli('plan', ...prompt).status, 'unsupported');
  });
}

test('R2 a nonempty Rules source must render instructions for every Codex startup variant', t => {
  const f = installedSetup(t);
  const rules = path.join(f.plugin, 'skills/rules');
  fs.writeFileSync(path.join(rules, 'SKILL.md'), 'Apply the rules for the host running this conversation: Codex\n');
  for (const file of ['codex.md', 'codex-gpt-6.2.md', 'codex-gpt-6.3-astra.md']) {
    const source = path.join(rules, file);
    const original = read(source);
    fs.writeFileSync(source, '<!-- subagent-only -->\nOnly worker rules\n<!-- /subagent-only -->\n');
    assert.equal(f.cli('plan', ...prompt).status, 'unsupported', file);
    fs.writeFileSync(source, original);
  }
});

for (const file of ['lib/rules-prompt.js', 'lib/rules-runtime', 'hooks/package.json']) {
  test('R2 inspect rejects a foreign startup override without executing it: ' + file, t => {
    const f = installedSetup(t, 'all');
    const marker = path.join(f.home, 'executed');
    fs.writeFileSync(path.join(f.packages.claude, file), file.endsWith('.json') ? '{"type":"module"}'
      : 'require("node:fs").writeFileSync(' + JSON.stringify(marker) + ', "ran");');
    const facts = f.cli('inspect', '--host', 'claude');
    assert.equal(fs.existsSync(marker), false);
    assert.equal(facts.supported, false);
  });
}

test('R2 a throwing runtime installed after approval blocks apply without any config or Setup writes', t => {
  const f = installedSetup(t);
  const before = read(f.config);
  const approved = f.cli('plan', ...prompt);
  assert.ok(approved.planDigest);
  fs.writeFileSync(path.join(f.plugin, 'lib/rules-runtime.js'), 'throw Error("Rules unavailable");');
  const result = f.cli('apply', ...prompt, '--expect', approved.planDigest);
  const startup = spawnSync(process.execPath, [path.join(f.plugin, 'hooks/run.js')], {
    cwd: f.home, env: f.env, input: JSON.stringify({ hook_event_name: 'SessionStart', cwd: f.home }),
    encoding: 'utf8', windowsHide: true,
  });
  assert.equal(startup.status, 1);
  assert.doesNotMatch(startup.stdout, /# Rules/);
  assert.ok(['conflict', 'unsupported'].includes(result.status), result.status);
  assert.equal(read(f.config), before);
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});

test('R2 approval binds the installed Rules even when changed content still renders successfully', t => {
  const f = installedSetup(t);
  const before = read(f.config);
  const approved = f.cli('plan', ...prompt);
  assert.ok(approved.planDigest);
  fs.appendFileSync(path.join(f.plugin, 'skills/rules/codex-gpt-6.3-astra.md'), '\nNew model guidance\n');
  const current = f.cli('plan', ...prompt);
  assert.ok(current.planDigest);
  const applied = f.cli('apply', ...prompt, '--expect', approved.planDigest);
  assert.deepEqual([current.planDigest !== approved.planDigest, applied.status, applied.reason], [true, 'conflict', 'replan']);
  assert.equal(read(f.config), before);
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});

test('B3 the installed shared Rules must compose with the configured language', t => {
  const f = installedSetup(t);
  const rules = path.join(f.plugin, 'skills/rules/SKILL.md');
  const shared = read(rules);
  fs.writeFileSync(rules, '# Rules without a host slot\n');
  assert.equal(f.cli('plan', ...prompt).status, 'unsupported');
  fs.writeFileSync(rules, shared);
  fs.unlinkSync(path.join(f.plugin, 'skills/rules/references/language-ko.md'));
  assert.ok(f.cli('plan', ...prompt).planDigest, 'the optional language is off');
  require('../plugins/emeth-discipline/lib/settings').writeSetting('language', 'ko', f.options);
  assert.equal(f.cli('inspect', '--host', 'codex').supported, false);
  assert.equal(f.cli('plan', ...prompt).status, 'unsupported');
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});

test('P6 all-host discovery never reads host settings, Rules or skill bodies', t => {
  const f = installedSetup(t, 'all');
  const guard = path.join(f.root, 'record-reads.cjs');
  const log = path.join(f.root, 'reads');
  fs.writeFileSync(log, '');
  fs.writeFileSync(guard, [
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    'const read = fs.readFileSync;',
    'fs.readFileSync = (file, ...args) => {',
    '  const name = path.basename(String(file));',
    "  if (['config.toml', 'config.json', 'settings.json'].includes(name) || name.endsWith('.md'))",
    "    fs.appendFileSync(process.env.READS_LOG, name + '\\n');",
    '  return read(file, ...args);',
    '};',
  ].join('\n'));
  f.env.READS_LOG = log;
  f.env.NODE_OPTIONS = '--require "' + guard.split(path.sep).join('/') + '"';
  const hosts = f.cli('inspect', '--host', 'all', '--discover').hosts;
  assert.deepEqual(hosts.filter(h => h.detected && h.installed).map(h => h.host), ['codex', 'claude', 'antigravity']);
  assert.equal(read(log), '');
  assert.equal(f.cli('inspect', '--host', 'codex').supported, true);
  assert.match(read(log), /config\.toml/);
  assert.match(read(log), /SKILL\.md/);
  assert.doesNotMatch(read(log), /settings\.json|config\.json|claude-code\.md|antigravity\.md/);
});

test('discovery is read-only, target inspection is local and neither starts a model', t => {
  const f = installedSetup(t, 'all');
  const guard = path.join(f.root, 'guard.cjs');
  fs.writeFileSync(guard, `
    const fs = require('node:fs');
    const stop = () => process.exit(90);
    for (const api of ['node:child_process', 'node:http', 'node:https', 'node:net']) {
      const mod = require(api);
      for (const key of ['exec','execFile','spawn','spawnSync','execSync','execFileSync','fork','request','connect']) {
        if (mod[key]) mod[key] = stop;
      }
    }
    global.fetch = stop;
    const read = fs.readFileSync;
    fs.readFileSync = (file, ...args) => {
      if (process.env.BLOCK_CLAUDE && String(file).startsWith(process.env.CLAUDE_CONFIG_DIR)) stop();
      return read(file, ...args);
    };
  `);
  f.env.NODE_OPTIONS = '--require "' + guard.split(path.sep).join('/') + '"';
  const hosts = f.cli('inspect', '--host', 'all', '--discover').hosts;
  assert.deepEqual(hosts.map(x => x.host), ['codex', 'claude', 'antigravity']);
  assert.ok(hosts.every(x => x.supported && !x.items));
  assert.deepEqual(discover({ env: f.env, hosts: ['codex'] }), hosts.slice(0, 1));
  f.env.BLOCK_CLAUDE = '1';
  const report = f.cli('inspect', '--host', 'codex');
  assert.equal(report.items.length, 1);
  assert.equal(report.items[0].id, 'codex.prompt');
  assert.equal(report.hooksTrusted, 'unconfirmed');
  assert.doesNotMatch(JSON.stringify(report), /claude|antigravity/i);
  fs.unlinkSync(path.join(f.plugin, 'hooks/run.js'));
  const missing = f.cli('inspect', '--host', 'codex');
  assert.equal(missing.detected, true);
  assert.equal(missing.installed, true);
  assert.equal(missing.status, 'unsupported');
  assert.equal(missing.items[0].supported, false);
  assert.equal(f.cli('plan', ...prompt).status, 'unsupported');
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});

test('identical Claude facts support different purposes without scripted ranking or forced changes', t => {
  const f = installedSetup(t, 'claude');
  const first = f.cli('inspect', '--host', 'claude');
  const item = first.items.find(x => x.id === simplify);
  assert.match(item.reason, /manual.*when Emeth covers simplification/);
  assert.equal(item.evidence, 'unconfirmed');
  assert.match(first.items.find(x => x.id === 'claude.skill.dataviz').reason, /Preserve dataviz/);
  const skill = read(path.join(f.plugin, 'skills/setup/SKILL.md'));
  assert.match(skill, /manual-only simplify if Emeth handles simplification; retain it for automatic native use/);
  assert.match(skill, /recommended, optional and observation-only/);
  assert.match(skill, /only if the answer would change the recommendation/);
  assert.match(skill, /Confirmed selection is approval.*Do not ask twice/);
  assert.match(skill, /deferred schemas, denied permissions and file counts/);
  assert.deepEqual(f.cli('inspect', '--host', 'claude'), first);
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});

test('cancellation, empty choice, paths, commands, foreign IDs and changed plans never acquire ownership', t => {
  const f = installedSetup(t);
  fs.rmdirSync(f.paths.dir);
  const before = read(f.config);
  const approved = f.cli('plan', ...prompt);
  assert.ok(approved.planDigest);
  assert.equal(f.cli('plan', '--host', 'codex').status, 'unchanged');
  for (const args of [
    ['plan', ...prompt, '--path', f.settings], ['apply', ...prompt, '--expect', approved.planDigest, '--command', 'PRIVATE_TOKEN'],
    ['restore', '--host', 'codex', '--select', '../file'], ['restore', '--host', 'codex', '--select'],
    ['apply', ...prompt, '--expect', approved.planDigest, '--host', 'claude'],
    ['plan', '--host', 'codex', '--select', 'claude.agent'], ['measure', '--host', 'codex', '--select', 'codex.mcp'],
    ['apply', '--host', 'codex', '--select', 'codex.prompt; PRIVATE_TOKEN'],
  ]) {
    const result = f.cli(...args);
    assert.equal(result.status, 'unsupported');
    assert.ok(result.action);
  }
  assert.equal(read(f.config), before);
  fs.appendFileSync(f.config, '# changed\n');
  assert.equal(f.cli('apply', ...prompt, '--expect', approved.planDigest).reason, 'replan');
  assert.equal(read(f.config), before + '# changed\n');
  assert.equal(fs.existsSync(f.paths.dir), false);
});

test('restore releases requested edits while preserving unselected and unrelated values', t => {
  const f = installedSetup(t, 'claude');
  f.apply('claude', '--select', simplify, 'claude.agent');
  const changed = { ...JSON.parse(read(f.settings)), agent: 'personal' };
  fs.writeFileSync(f.settings, JSON.stringify(changed));
  const conflict = f.cli('restore', '--host', 'claude');
  assert.equal(conflict.status, 'conflict');
  assert.deepEqual(conflict.ids, ['claude.agent']);
  assert.equal(f.cli('restore', '--host', 'claude', '--release').status, 'applied-pending-session');
  delete changed.skillOverrides;
  assert.deepEqual(JSON.parse(read(f.settings)), changed);
  assert.deepEqual(f.cli('status', '--host', 'claude').selectedIds, []);
});

for (const operation of ['restore', 'deselect']) test('P1 finalizing a committed apply still executes ' + operation, t => {
  const f = installedSetup(t);
  const original = read(f.config);
  f.apply('codex', '--select', 'codex.prompt');
  const managed = f.targets('codex').prompt[0].file;
  const args = ['--host', 'codex', '--deselect', 'codex.prompt'];
  const approved = f.cli('plan', ...args);
  assert.ok(approved.planDigest && fs.existsSync(managed));
  const state = JSON.parse(read(f.paths.state));
  const entry = Object.values(state.hosts)[0];
  const journal = JSON.stringify({ schemaVersion: 1, transactionId: state.transactionId, host: 'codex',
    root: entry.root, entries: [], private: 'PRIVATE_TOKEN' });
  fs.writeFileSync(f.paths.journal, journal);
  assert.equal(f.cli('status', '--host', 'codex').interruptedHost, 'codex');
  assert.equal(read(f.paths.journal), journal);
  const result = operation === 'restore' ? f.cli('restore', '--host', 'codex')
    : f.cli('apply', ...args, '--expect', approved.planDigest);
  assert.equal(result.status, 'applied-pending-session');
  assert.equal(read(f.config), original);
  assert.deepEqual(f.cli('status', '--host', 'codex').selectedIds, []);
  assert.deepEqual(JSON.parse(read(f.paths.state)).hosts, {});
  assert.equal(fs.existsSync(managed), false);
  assert.equal(fs.existsSync(f.paths.journal), false);
});

test('measurement failure, missing renderer and unsupported comparison do not report zero savings', t => {
  const f = installedSetup(t);
  const before = read(f.config);
  const unsupported = f.cli('measure', '--host', 'claude', '--select', simplify);
  const failed = f.cli('measure', ...prompt);
  f.env.PATH = '';
  const unknown = f.cli('measure', ...prompt);
  assert.deepEqual([unsupported.status, failed.status, unknown.status], ['unsupported', 'failed', 'unknown']);
  for (const value of [unsupported, failed, unknown]) assert.equal(value.savedCharacters, undefined);
  assert.equal(read(f.config), before);
  fs.writeFileSync(f.config, 'model_instructions_file = "private.md"\n' + before);
  const custom = f.cli('measure', ...prompt);
  assert.equal(custom.reason, 'custom-baseline-not-copied');
  assert.equal(custom.savedCharacters, undefined);
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});

if (process.env.EMETH_STAGE4_CODEX_BINARY) test('native Codex measurement renders matching isolated inputs without changing host config', t => {
  const f = installedSetup(t);
  f.env.PATH = path.dirname(process.env.EMETH_STAGE4_CODEX_BINARY);
  const original = read(f.config);
  const report = f.cli('measure', ...prompt);
  assert.equal(report.status, 'measured', JSON.stringify(report));
  assert.equal(report.model, 'gpt-6.3-astra');
  assert.equal(report.after.characters, 1770);
  assert.equal(report.after.hash, '6ecfd03ea1a54f260255f928f2c0038206dbdfc815da297f230a6eb56e08dda6');
  assert.equal(report.savedCharacters, report.before.characters - 1770);
  assert.equal(read(f.config), original);
  assert.deepEqual(fs.readdirSync(f.env.CODEX_HOME).sort(), ['config.toml', 'plugins']);
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
  t.diagnostic(JSON.stringify(report));
});

test('selection adds, deselection restores only one item and status separates hook trust from static support', t => {
  const f = installedSetup(t, 'claude');
  const original = read(f.settings);
  f.apply('claude', '--select', simplify);
  f.apply('claude', '--select', 'claude.agent');
  assert.equal(JSON.parse(read(f.settings)).skillOverrides.simplify, 'user-invocable-only');
  const first = f.cli('status', '--host', 'claude');
  assert.equal(first.status, 'applied-pending-session');
  assert.equal(first.maintenance, 'unconfirmed');
  assert.equal(first.account, 'unconfirmed');
  assert.equal(status({ host: 'claude', env: f.env, evidence: { claude: { hooksTrusted: true } } }).maintenance, 'verified');
  f.apply('claude', '--deselect', simplify);
  f.apply('claude', '--select', 'claude.no-glob');
  assert.equal(JSON.parse(read(f.settings)).skillOverrides, undefined);
  const all = f.cli('status').hosts;
  assert.deepEqual(all.find(x => x.host === 'claude').selectedIds, ['claude.agent', 'claude.no-glob']);
  fs.unlinkSync(path.join(f.plugin, 'hooks/claude-hooks.json'));
  const without = f.cli('status', '--host', 'claude');
  assert.equal(without.status, 'unsupported');
  assert.equal(without.maintenance, 'unconfirmed');
  assert.equal(f.cli('restore', '--host', 'claude').status, 'applied-pending-session');
  assert.equal(read(f.settings), original);
});
