'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { installedSetup } = require('./helpers/stage4-fixture');

const host = ['--host', 'codex'];
const prompt = 'codex.prompt';
const read = file => fs.readFileSync(file, 'utf8');

for (const operation of ['restore', 'approved deselection']) {
  test('Codex keeps the installed prompt if the previous instructions become unusable before ' + operation, t => {
    const f = installedSetup(t, 'codex');
    const previous = path.join(f.env.CODEX_HOME, 'personal.md');
    const original = 'model_instructions_file = "personal.md" # mine\n' + read(f.config);
    fs.writeFileSync(previous, 'My original instructions');
    fs.writeFileSync(f.config, original);
    const applied = f.apply('codex', '--select', prompt, '--replace', prompt);
    const managed = applied.changes.find(change => change.file === f.config).after;
    const installed = read(f.config);
    const content = read(managed);

    let blocked;
    if (operation === 'restore') {
      fs.unlinkSync(previous);
      blocked = f.cli('restore', ...host);
      assert.equal(fs.existsSync(previous), false);
    } else {
      const choice = [...host, '--deselect', prompt];
      const approved = f.cli('plan', ...choice);
      assert.ok(approved.planDigest);
      // The reference did not change, but its target is no longer a UTF-8 instructions file.
      const invalid = Buffer.from([0xff, 0xfe, 0x61, 0]);
      fs.writeFileSync(previous, invalid);
      blocked = f.cli('apply', ...choice, '--expect', approved.planDigest);
      assert.deepEqual(fs.readFileSync(previous), invalid);
    }
    assert.equal(read(f.config), installed);
    assert.equal(read(managed), content);
    assert.deepEqual(f.cli('status', ...host).selectedIds, [prompt]);
    assert.match(blocked.action, /original|previous|personal\.md|model_instructions_file|instructions|prompt/i);
    assert.match(blocked.action, /restore|recover|repair|replace|recreate|provide|readable|fix/i);

    fs.writeFileSync(previous, 'My recovered instructions');
    assert.equal(f.cli('restore', ...host).status, 'applied-pending-session');
    assert.equal(read(f.config), original);
    assert.equal(read(previous), 'My recovered instructions');
    assert.equal(fs.existsSync(managed), false);
  });
}
