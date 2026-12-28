'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { installedSetup } = require('./helpers/stage4-fixture');

test('changing CODEX_HOME cannot recreate a deleted retained file still referenced in the original home', t => {
  const first = installedSetup(t, 'codex');
  const second = installedSetup(t, 'codex');
  // Changing CODEX_HOME does not change the user-wide Setup directory.
  second.env.EMETH_SETUP_DIR = first.env.EMETH_SETUP_DIR;
  const choice = ['--host', 'codex', '--select', 'codex.prompt'];
  const result = first.apply('codex', '--select', 'codex.prompt');
  const managed = result.changes.find(change => change.file === first.config).after;
  const profile = path.join(first.env.CODEX_HOME, 'review.config.toml');
  const setting = 'model_instructions_file = ' + JSON.stringify(managed);
  fs.writeFileSync(profile, setting);
  assert.deepEqual(first.cli('restore', '--host', 'codex').retained, [managed]);
  fs.unlinkSync(managed);
  assert.ok(!first.cli('plan', ...choice).planDigest);

  const plan = second.cli('plan', ...choice);
  if (plan.planDigest) second.cli('apply', ...choice, '--expect', plan.planDigest);
  assert.equal(fs.readFileSync(profile, 'utf8'), setting);
  assert.ok(!fs.existsSync(managed), 'the second home silently reconnected the first profile to its new prompt');
});
