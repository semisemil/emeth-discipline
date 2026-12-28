'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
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

for (const condition of ['no trust', 'wrong hook index', 'wrong command hash', 'bundle changed']) {
  test('Codex distinguishes installed and enabled Rules from trusted startup: ' + condition, t => {
    const f = installedSetup(t, 'codex');
    const choice = [...host, '--select', prompt];
    const approved = f.cli('plan', ...choice);
    assert.ok(approved.planDigest);
    if (condition === 'bundle changed') {
      // Same startup command and trust records, different installed plugin content.
      fs.appendFileSync(path.join(f.plugin, 'skills/setup/SKILL.md'), '\nA local edit.\n');
    } else {
      const enabled = '[plugins."emeth-discipline@emeth-discipline"]\nenabled = true\n';
      const key = 'emeth-discipline@emeth-discipline:hooks/codex-hooks.json:session_start:0:0';
      // Use the installed pair, or a recorded Codex 0.180 pair for negative inputs on a trust-free baseline.
      const saved = read(f.config).split('[hooks.state."' + key + '"]')[1]?.split('[')[0] ??
        '\ntrusted_hash = "sha256:9a667bb0f9a036bba25ce5636e64d281ff76d14b5bda49ab8646653bd1150f6a"\n' +
        'trusted_content_hash = "sha256:599a1d0b1ad1d26630bdf46bf5f0962686fbbd35a5bf17f6a24501fe1e629012"\n';
      const other = 'sha256:f27f0145f78fcbbfd1429da8d0a9738c52328d3922c7ded1d79330e69c3e4be9';
      const record = '[hooks.state."' + key + '"]' + saved;
      const trust = condition === 'no trust' ? '' : condition === 'wrong hook index'
        ? record.replace(':session_start:0:0"', ':session_start:0:1"')
        : record.replace(/^trusted_hash\s*=.*$/m, 'trusted_hash = "' + other + '"');
      fs.writeFileSync(f.config, enabled + trust);
    }
    const untouched = read(f.config);
    const report = f.cli('inspect', ...host);
    const plan = f.cli('plan', ...choice);
    const applied = f.cli('apply', ...choice, '--expect', approved.planDigest);
    assert.equal(read(f.config), untouched, 'Setup must not grant trust or install the prompt');
    assert.deepEqual(fs.readdirSync(f.paths.dir), []);
    assert.deepEqual([report.installed, report.enabled, report.supported], [true, true, false]);
    assert.equal(report.items.find(item => item.id === prompt).supported, false);
    assert.notEqual(report.hooksTrusted, 'verified');
    assert.match(JSON.stringify([report.reason, report.hooksTrusted, report.action]), /trust/i);
    assert.equal(f.cli('status', ...host).supported, false);
    assert.equal(plan.planDigest, undefined);
    assert.ok(['unsupported', 'conflict'].includes(applied.status));
  });
}

for (const settings of [
  'features = { hooks = true, } # trailing comma',
  'mcp_servers = {\r\n  extra = { command = "PRIVATE_TOKEN", args = ["},#"], }, # nested\r\n}',
]) {
  test('Codex preserves valid inline TOML through apply and restore: ' + settings.split(' ')[0], t => {
    const f = installedSetup(t, 'codex');
    const original = '# my settings\r\n' + settings + '\r\n' + read(f.config).replaceAll('\n', '\r\n');
    fs.writeFileSync(f.config, original);
    assert.equal(f.cli('inspect', ...host).supported, true);
    const result = f.apply('codex', '--select', prompt);
    const managed = result.changes.find(change => change.file === f.config).after;
    assert.equal(read(f.config).replace('model_instructions_file = ' + JSON.stringify(managed) + '\r\n', ''), original);
    assert.equal(f.cli('restore', ...host).status, 'applied-pending-session');
    assert.equal(read(f.config), original);
    assert.equal(fs.existsSync(managed), false);
  });
}

test('Codex still rejects a multiline inline table missing a comma between entries', t => {
  const f = installedSetup(t, 'codex');
  const invalid = 'features = {\n  hooks = true\n  web_search_request = false,\n}\n' + read(f.config);
  fs.writeFileSync(f.config, invalid);
  assert.equal(f.cli('inspect', ...host).supported, false);
  assert.equal(f.cli('plan', ...host, '--select', prompt).planDigest, undefined);
  assert.equal(read(f.config), invalid);
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});

for (const reason of ['referenced', 'uncheckable']) {
  test('Codex manual recovery keeps the retained path and hash: profile ' + reason, t => {
    const f = installedSetup(t, 'codex');
    const original = read(f.config);
    const result = f.apply('codex', '--select', prompt);
    const managed = result.changes.find(change => change.file === f.config).after;
    const content = fs.readFileSync(managed);
    const expected = crypto.createHash('sha256').update(content).digest('hex');
    const profile = path.join(f.env.CODEX_HOME, 'review.config.toml');
    const settings = 'model_instructions_file = ' + (reason === 'referenced' ? JSON.stringify(managed) : '"unfinished');
    fs.writeFileSync(profile, settings);
    const restored = f.cli('restore', ...host);
    assert.deepEqual(restored.retained, [managed]);
    assert.equal(read(f.config), original);
    assert.equal(read(profile), settings);
    assert.deepEqual(fs.readFileSync(managed), content);

    // Later checks must compare with the retained bytes, not bless the user's subsequent edits.
    fs.writeFileSync(managed, 'My edits');
    fs.unlinkSync(profile);
    const status = f.cli('status', ...host);
    assert.deepEqual(status.selectedIds, []);
    const guide = read(status.recoveryGuide);
    assert.ok(guide.split(/\r?\n/).some(line => line.includes(managed) && line.includes(expected)), guide);
    assert.match(guide, /profile/i);
    assert.equal(read(managed), 'My edits');
  });
}
