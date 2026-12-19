'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const test = require('node:test');
const { installedSetup } = require('./helpers/stage4-fixture');
const { HOSTS, ITEMS, hostKey, targetKey, setupPaths, sha256 } = require('../plugins/emeth-discipline/lib/setup/contracts');
const { getHostAdapter, listHostAdapters, inspectHost } = require('../plugins/emeth-discipline/lib/setup/hosts');
const { createPlan } = require('../plugins/emeth-discipline/lib/setup/plan');
const { applyPlan, restoreSelections } = require('../plugins/emeth-discipline/lib/setup/state');
const { refresh } = require('../plugins/emeth-discipline/lib/setup/refresh');

const host = 'codex';
const retired = { host, select: ['codex.prompt'] };
const read = file => fs.readFileSync(file, 'utf8');

test('Setup exposes only Claude Code and Antigravity, even when invoked from Codex', t => {
  const f = installedSetup(t, 'all');
  assert.deepEqual(HOSTS, ['claude', 'antigravity']);
  assert.deepEqual(listHostAdapters().map(a => a.host), HOSTS);
  assert.deepEqual(f.cli('inspect', '--host', 'all', '--discover').hosts.map(h => h.host), HOSTS);
  const status = f.cli('status');
  assert.deepEqual(status.hosts.map(h => h.host), HOSTS);
  assert.match(status.notice, /does not manage Codex/);
  assert.deepEqual(f.cli(), status);
  assert.ok(!Object.hasOwn(ITEMS, retired.select[0]));
  assert.throws(() => getHostAdapter(host), /Unsupported/);
  assert.throws(() => f.targets(host), /Unsupported/);
  for (const file of ['skills/setup/assets/codex.md', 'lib/setup/hosts/codex.js']) {
    assert.equal(fs.existsSync(path.join(f.plugin, file)), false);
  }
  for (const file of ['skills/setup/SKILL.md', 'skills/setup/SPEC.md', 'skills/setup/agents/openai.yaml', 'skills/setup/scripts/setup.js', '../../README.md']) {
    const source = read(path.resolve(__dirname, '../plugins/emeth-discipline', file));
    assert.doesNotMatch(source, /codex\.prompt|model_instructions_file|common base prompt|Codex 공통 지침/);
  }
});

for (const command of ['inspect', 'status', 'measure', 'plan', 'apply', 'restore']) {
  test('Codex ' + command + ' reports native instructions without reading or editing host settings', t => {
    const f = installedSetup(t, host);
    const guard = path.join(f.home, 'guard.cjs');
    fs.writeFileSync(guard, [
      "const fs = require('node:fs');",
      "for (const name of ['readFileSync','writeFileSync','openSync','renameSync','unlinkSync']) {",
      '  const original = fs[name];',
      '  fs[name] = (...args) => {',
      '    if (args.includes(process.env.CONFIG)) process.exit(91);',
      '    return original(...args);',
      '  };',
      '}',
    ].join('\n'));
    f.env.NODE_OPTIONS = '--require "' + guard.split(path.sep).join('/') + '"';
    f.env.CONFIG = f.config;
    const args = ['--host', host];
    if (!['inspect', 'status'].includes(command)) args.push('--select', ...retired.select);
    if (command === 'apply') args.push('--expect', 'a'.repeat(64));
    const custom = 'model_instructions_file = "mine.md"\r\n' + read(f.config);
    fs.writeFileSync(f.config, custom);
    const report = f.cli(command, ...args);
    assert.equal(report.status, 'unsupported');
    assert.equal(report.supported, false);
    assert.match(report.action, /does not manage Codex.*native instructions.*plugin hooks/);
    assert.equal(report.planDigest, undefined);
    assert.deepEqual(report.items, []);
    assert.equal(read(f.config), custom);
    fs.unlinkSync(f.config);
    assert.equal(f.cli(command, ...args).reason, 'codex-not-managed');
    assert.equal(fs.existsSync(f.config), false);
    assert.deepEqual(fs.readdirSync(f.paths.dir), []);
  });
}

test('retired selections cannot acquire a lock, claim ownership or trigger startup maintenance', t => {
  const f = installedSetup(t, host);
  fs.rmdirSync(f.paths.dir);
  for (const operation of [createPlan, applyPlan, restoreSelections]) {
    assert.equal(operation(retired, f.options).status, 'unsupported');
  }
  assert.deepEqual(refresh({ hook_event_name: 'SessionStart' }, f.options), { status: 'unchanged' });
  assert.equal(fs.existsSync(f.paths.dir), false);
  assert.equal(f.cli('--host', host).reason, 'codex-not-managed');
});

test('with default user paths, Codex diagnostics find hooks but never create settings or a managed directory', t => {
  const f = installedSetup(t, host);
  delete f.env.CODEX_HOME;
  delete f.env.EMETH_SETUP_DIR;
  fs.unlinkSync(f.config);
  const { dir } = setupPaths(f.options);
  if (process.platform === 'win32') assert.equal(dir, path.join(f.env.APPDATA, 'emeth', 'setup'));
  const result = f.cli('inspect', '--host', host, '--discover');
  assert.deepEqual([result.hooks, result.supported, result.reason], [true, false, 'codex-not-managed']);
  assert.equal(f.cli('apply', '--host', host, '--select', ...retired.select).reason, 'codex-not-managed');
  assert.equal(fs.existsSync(f.config), false);
  assert.equal(fs.existsSync(dir), false);
});

test('a broken Setup store cannot turn a Codex request into a recovery or repair operation', t => {
  const f = installedSetup(t, host);
  fs.writeFileSync(f.paths.state, '{invalid');
  fs.writeFileSync(f.paths.journal, 'not a journal');
  assert.equal(f.cli('status', '--host', host).reason, 'codex-not-managed');
  for (const operation of [createPlan, applyPlan, restoreSelections]) {
    assert.equal(operation(retired, f.options).reason, 'unknown-host');
  }
  assert.deepEqual(refresh({ hook_event_name: 'SessionStart' }, f.options), { status: 'unchanged' });
  assert.equal(read(f.paths.state), '{invalid');
  assert.equal(read(f.paths.journal), 'not a journal');
});

test('Codex hook diagnostics check the matching package, not an inherited plugin or a Windows override', t => {
  const f = installedSetup(t, 'all');
  const inspect = () => inspectHost(host, { ...f.options, platform: 'win32' });
  f.env.PLUGIN_ROOT = f.packages.claude;
  assert.equal(inspect().hooks, true);
  assert.equal(inspect().hooksTrusted, 'unconfirmed');
  const file = path.join(f.plugin, 'hooks/codex-hooks.json');
  const hooks = JSON.parse(read(file));
  hooks.hooks.SessionStart[0].hooks[0].commandWindows = 'node missing.js';
  fs.writeFileSync(file, JSON.stringify(hooks));
  assert.equal(inspect().hooks, false);
  fs.unlinkSync(path.join(f.plugin, '.codex-plugin/plugin.json'));
  assert.equal(inspect().installed, false);
});

for (const [model, file] of [[undefined, 'codex.md'], ['gpt-6.2-sol', 'codex-gpt-6.2.md'], ['gpt-6.3-astra', 'codex-gpt-6.3-astra.md']]) {
  test('Codex loads ' + file + ' without loading Setup', t => {
    const f = installedSetup(t, host);
    const marker = path.join(f.home, 'setup-loaded');
    fs.writeFileSync(path.join(f.plugin, 'lib/setup/refresh.js'),
      'require("node:fs").writeFileSync(' + JSON.stringify(marker) + ', "loaded");');
    fs.appendFileSync(path.join(f.plugin, 'skills/rules', file), '\nSelected ' + file + '\n');
    const config = read(f.config);
    const response = execFileSync(process.execPath, [path.join(f.plugin, 'hooks/run.js'), '--host', host], {
      cwd: f.home, env: f.env, windowsHide: true, encoding: 'utf8',
      input: JSON.stringify({ hook_event_name: 'SessionStart', source: 'startup', cwd: f.home, session_id: file, model }),
    });
    const body = JSON.parse(response).hookSpecificOutput.additionalContext;
    assert.match(body, /# Rules/);
    assert.ok(body.includes('Selected ' + file));
    assert.equal(fs.existsSync(marker), false);
    assert.equal(read(f.config), config);
    assert.deepEqual(fs.readdirSync(f.paths.dir), []);
  });
}

test('an old Codex journal and ownership stay inert while both managed hosts apply and restore', t => {
  const f = installedSetup(t, 'all');
  const root = f.env.CODEX_HOME;
  const key = hostKey(host, root);
  const file = path.join(f.paths.dir, 'managed', 'codex.md');
  fs.mkdirSync(path.dirname(file));
  fs.writeFileSync(file, 'previous instructions');
  const record = { file, key: [], kind: 'managed', ids: retired.select, originallyExisted: false, lastAppliedHash: sha256(read(file)) };
  const reference = { file: f.config, key: ['model_instructions_file'], kind: 'toml', ids: retired.select,
    originallyExisted: true, originalValue: 'custom.md', lastAppliedValue: file, lastAppliedHash: sha256(JSON.stringify(file)) };
  fs.writeFileSync(f.config, 'model_instructions_file = ' + JSON.stringify(file) + '\n' + read(f.config));
  const legacy = { host, root, selectedIds: retired.select, targets: { [targetKey(record)]: record, [targetKey(reference)]: reference } };
  fs.writeFileSync(f.paths.state, JSON.stringify({ schemaVersion: 1, hosts: { [key]: legacy }, conflicts: {} }));
  const journal = JSON.stringify({ schemaVersion: 1, host, root, entries: [] });
  fs.writeFileSync(f.paths.journal, journal);
  const config = read(f.config);
  assert.equal(f.cli('restore', '--host', host).reason, 'codex-not-managed');
  for (const target of HOSTS) {
    f.apply(target, '--select', target + '.agent');
    assert.equal(f.cli('restore', '--host', target).status, 'applied-pending-session');
  }
  assert.deepEqual(JSON.parse(read(f.paths.state)).hosts, { [key]: legacy });
  assert.equal(read(f.paths.journal), journal);
  assert.equal(read(f.config), config);
  assert.equal(read(file), 'previous instructions');
});
