'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { installedSetup } = require('./helpers/stage4-fixture');

const host = ['--host', 'codex'];
const choice = [...host, '--select', 'codex.prompt'];
const read = file => fs.readFileSync(file, 'utf8');

test('a trusted Rules registration is not runnable when Codex disables plugins globally', t => {
  const f = installedSetup(t, 'codex');
  const disabled = 'features.plugins = false\n' + read(f.config);
  fs.writeFileSync(f.config, disabled);
  const report = f.cli('inspect', ...host);
  const plan = f.cli('plan', ...choice);
  assert.deepEqual([report.installed, report.enabled, report.supported, Boolean(plan.planDigest)], [true, false, false, false]);
  assert.equal(read(f.config), disabled);
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});

test('restore keeps the current prompt when Codex would trim the previous instructions to empty', t => {
  const f = installedSetup(t, 'codex');
  const previous = path.join(f.env.CODEX_HOME, 'personal.md');
  fs.writeFileSync(previous, 'My instructions');
  fs.writeFileSync(f.config, 'model_instructions_file = "personal.md"\n' + read(f.config));
  const result = f.apply('codex', '--select', 'codex.prompt', '--replace');
  const managed = result.changes.find(change => change.file === f.config).after;
  const installed = read(f.config);
  // Rust str::trim treats NEXT LINE as Unicode White_Space, unlike JS String.trim.
  fs.writeFileSync(previous, '\u0085\n');
  const restored = f.cli('restore', ...host);
  assert.equal(read(f.config), installed);
  assert.ok(fs.existsSync(managed));
  assert.match(restored.action, /recover|repair|restore/i);
});

test('reselection cannot recreate a deleted retained prompt still referenced by another profile', t => {
  const f = installedSetup(t, 'codex');
  const original = read(f.config);
  const result = f.apply('codex', '--select', 'codex.prompt');
  const managed = result.changes.find(change => change.file === f.config).after;
  const profile = path.join(f.env.CODEX_HOME, 'other.config.toml');
  const setting = 'model_instructions_file = ' + JSON.stringify(managed);
  fs.writeFileSync(profile, setting);
  assert.deepEqual(f.cli('restore', ...host).retained, [managed]);
  fs.unlinkSync(managed);
  assert.equal(f.cli('plan', ...choice).planDigest, undefined);
  assert.equal(read(f.config), original);
  assert.equal(read(profile), setting);
  assert.ok(!fs.existsSync(managed));
});

test('recovery of an interrupted first install keeps a receipt for an unchanged prompt needed by a profile', t => {
  const f = installedSetup(t, 'codex');
  const original = read(f.config);
  const managed = f.cli('plan', ...choice).changes.find(change => change.file === f.config).after;
  f.interruptApply(f.config, ...choice);
  const hash = createHash('sha256').update(fs.readFileSync(managed)).digest('hex');
  const profile = path.join(f.env.CODEX_HOME, 'other.config.toml');
  fs.writeFileSync(profile, 'model_instructions_file = ' + JSON.stringify(managed));
  const recovery = f.cli('restore', ...host);
  if (recovery.status === 'recovery-needed') f.cli('restore', ...host, '--release');
  const status = f.cli('status', ...host);
  assert.deepEqual(status.selectedIds, []);
  assert.equal(read(f.config), original);
  assert.ok(fs.existsSync(managed));
  assert.ok(status.recoveryGuide && read(status.recoveryGuide).split('\n').some(line => line.includes(managed) && line.includes(hash)));
  assert.ok(!f.cli('plan', ...choice).planDigest);
  fs.unlinkSync(profile);
  assert.ok(f.cli('plan', ...choice).planDigest);
});
