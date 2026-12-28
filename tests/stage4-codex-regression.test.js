'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { installedSetup } = require('./helpers/stage4-fixture');

test('Codex restore retains the prompt used by a separate --profile configuration', t => {
  const f = installedSetup(t, 'codex');
  const original = fs.readFileSync(f.config, 'utf8');
  const result = f.apply('codex', '--select', 'codex.prompt');
  const managed = result.changes.find(change => change.file === f.config).after;
  const content = fs.readFileSync(managed, 'utf8');
  // Codex 0.134+ loads --profile deep-review from its own config file.
  const profile = path.join(f.env.CODEX_HOME, 'deep-review.config.toml');
  const settings = 'model_instructions_file = ' + JSON.stringify(managed) + '\n';
  fs.writeFileSync(profile, settings);

  const restored = f.cli('restore', '--host', 'codex');
  assert.equal(restored.status, 'applied-pending-session');
  assert.equal(fs.readFileSync(f.config, 'utf8'), original);
  assert.equal(fs.readFileSync(profile, 'utf8'), settings);
  assert.ok(fs.existsSync(managed), 'the --profile deep-review prompt was deleted');
  assert.equal(fs.readFileSync(managed, 'utf8'), content);
  assert.deepEqual(restored.retained, [managed]);
});

test('Codex requires the enabled Rules hook, not an enabled work-records hook at the original index', t => {
  const f = installedSetup(t, 'codex');
  const file = path.join(f.plugin, 'hooks/codex-hooks.json');
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
  manifest.hooks.SessionStart.reverse();
  fs.writeFileSync(file, JSON.stringify(manifest));
  const key = 'emeth-discipline@emeth-discipline:hooks/codex-hooks.json:session_start:1:0';
  fs.appendFileSync(f.config, '[hooks.state."' + key + '"]\nenabled = false\n');

  const inspect = f.cli('inspect', '--host', 'codex');
  const plan = f.cli('plan', '--host', 'codex', '--select', 'codex.prompt');
  assert.deepEqual([inspect.supported, Boolean(plan.planDigest)], [false, false]);
});
