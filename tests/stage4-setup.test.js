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
const selectAgent = ['--host', 'claude', '--select', 'claude.agent'];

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

test('P6 a broken installed Rules module prevents inspection eligibility, planning and previously approved apply', t => {
  const f = installedSetup(t);
  const original = read(f.settings);
  const approved = f.cli('plan', ...selectAgent);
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
    const inspection = f.cli('inspect', '--host', 'claude');
    const plan = f.cli('plan', ...selectAgent);
    const applied = f.cli('apply', ...selectAgent, '--expect', approved.planDigest);
    assert.deepEqual([inspection.supported, plan.status, plan.planDigest, applied.status],
      [false, 'unsupported', undefined, 'unsupported'], relative);
    assert.equal(read(f.settings), original);
    assert.deepEqual(fs.readdirSync(f.paths.dir), []);
    fs.writeFileSync(file, source);
  }
});

test('R2 approval binds the installed Rules even when changed content still renders successfully', t => {
  const f = installedSetup(t);
  const before = read(f.settings);
  const approved = f.cli('plan', ...selectAgent);
  assert.ok(approved.planDigest);
  fs.appendFileSync(path.join(f.plugin, 'skills/rules/claude-code.md'), '\nNew model guidance\n');
  const current = f.cli('plan', ...selectAgent);
  assert.ok(current.planDigest);
  const applied = f.cli('apply', ...selectAgent, '--expect', approved.planDigest);
  assert.deepEqual([current.planDigest !== approved.planDigest, applied.status, applied.reason], [true, 'conflict', 'replan']);
  assert.equal(read(f.settings), before);
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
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
      if (process.env.BLOCK_ANTIGRAVITY && String(file).startsWith(process.env.GEMINI_CONFIG_DIR)) stop();
      return read(file, ...args);
    };
  `);
  f.env.NODE_OPTIONS = '--require "' + guard.split(path.sep).join('/') + '"';
  const hosts = f.cli('inspect', '--host', 'all', '--discover').hosts;
  assert.deepEqual(hosts.map(x => x.host), ['codex', 'claude', 'antigravity']);
  assert.ok(hosts.every(x => x.supported && !x.items));
  assert.deepEqual(discover({ env: f.env, hosts: ['claude'] }), hosts.filter(h => h.host === 'claude'));
  f.env.BLOCK_ANTIGRAVITY = '1';
  const report = f.cli('inspect', '--host', 'claude');
  assert.ok(report.items.some(item => item.id === 'claude.agent' && item.supported));
  assert.equal(report.hooksTrusted, 'unconfirmed');
  assert.doesNotMatch(JSON.stringify(report), /codex|antigravity/i);
  fs.unlinkSync(path.join(f.packages.claude, 'hooks/run.js'));
  const missing = f.cli('inspect', '--host', 'claude');
  assert.equal(missing.detected, true);
  assert.equal(missing.installed, true);
  assert.equal(missing.status, 'unsupported');
  assert.equal(missing.items[0].supported, false);
  assert.equal(f.cli('plan', ...selectAgent).status, 'unsupported');
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});

test('cancellation, empty choice, paths, commands, foreign IDs and changed plans never acquire ownership', t => {
  const f = installedSetup(t);
  fs.rmdirSync(f.paths.dir);
  const before = read(f.settings);
  const approved = f.cli('plan', ...selectAgent);
  assert.ok(approved.planDigest);
  assert.equal(f.cli('plan', '--host', 'claude').status, 'unchanged');
  for (const args of [
    ['plan', ...selectAgent, '--path', f.settings], ['apply', ...selectAgent, '--expect', approved.planDigest, '--command', 'PRIVATE_TOKEN'],
    ['restore', '--host', 'claude', '--select', '../file'], ['restore', '--host', 'claude', '--select'],
    ['apply', ...selectAgent, '--expect', approved.planDigest, '--host', 'claude'],
    ['plan', '--host', 'claude', '--select', 'antigravity.agent'], ['measure', '--host', 'claude', '--select', 'claude.mcp'],
    ['apply', '--host', 'claude', '--select', 'claude.agent; PRIVATE_TOKEN'],
  ]) {
    const result = f.cli(...args);
    assert.equal(result.status, 'unsupported');
    assert.ok(result.action);
  }
  assert.equal(read(f.settings), before);
  fs.appendFileSync(f.settings, '\n ');
  assert.equal(f.cli('apply', ...selectAgent, '--expect', approved.planDigest).reason, 'replan');
  assert.equal(read(f.settings), before + '\n ');
  assert.equal(fs.existsSync(f.paths.dir), false);
});

for (const operation of ['restore', 'deselect']) test('P1 finalizing a committed apply still executes ' + operation, t => {
  const f = installedSetup(t, 'antigravity');
  const { definition, provider } = f.targets('antigravity');
  const managed = definition[0].file;
  const config = provider[0].file;
  const original = { agents: { defaultProvider: 'antigravity', providers: { custom: { label: 'PRIVATE_TOKEN' } } } };
  fs.writeFileSync(config, JSON.stringify(original));
  const ids = ['antigravity.agent', 'antigravity.paseo'];
  f.apply('antigravity', '--select', ...ids);
  assert.ok(JSON.parse(read(config)).agents.providers['emeth-agy']);
  const args = ['--host', 'antigravity', '--deselect', ...ids];
  const approved = f.cli('plan', ...args);
  assert.ok(approved.planDigest && fs.existsSync(managed));
  const state = JSON.parse(read(f.paths.state));
  const entry = Object.values(state.hosts)[0];
  const journal = JSON.stringify({ schemaVersion: 1, transactionId: state.transactionId, host: 'antigravity',
    root: entry.root, entries: [], private: 'PRIVATE_TOKEN' });
  fs.writeFileSync(f.paths.journal, journal);
  assert.equal(f.cli('status', '--host', 'antigravity').interruptedHost, 'antigravity');
  assert.equal(read(f.paths.journal), journal);
  const result = operation === 'restore' ? f.cli('restore', '--host', 'antigravity')
    : f.cli('apply', ...args, '--expect', approved.planDigest);
  assert.equal(result.status, 'applied-pending-session');
  assert.deepEqual(JSON.parse(read(config)), original);
  assert.deepEqual(f.cli('status', '--host', 'antigravity').selectedIds, []);
  assert.deepEqual(JSON.parse(read(f.paths.state)).hosts, {});
  assert.equal(fs.existsSync(managed), false);
  assert.equal(fs.existsSync(f.paths.journal), false);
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
  f.apply('claude', '--select', 'claude.no-glob-grep');
  assert.equal(JSON.parse(read(f.settings)).skillOverrides, undefined);
  const all = f.cli('status').hosts;
  assert.deepEqual(all.find(x => x.host === 'claude').selectedIds, ['claude.agent', 'claude.no-glob-grep']);
  fs.unlinkSync(path.join(f.plugin, 'hooks/claude-hooks.json'));
  const without = f.cli('status', '--host', 'claude');
  assert.equal(without.status, 'unsupported');
  assert.equal(without.maintenance, 'unconfirmed');
  assert.equal(f.cli('restore', '--host', 'claude').status, 'applied-pending-session');
  assert.equal(read(f.settings), original);
});
