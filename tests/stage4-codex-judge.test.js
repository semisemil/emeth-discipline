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
