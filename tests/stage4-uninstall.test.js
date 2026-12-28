'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { installedSetup } = require('./helpers/stage4-fixture');

const read = file => fs.readFileSync(file, 'utf8');
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

// After removing the actual installed package, use only its surviving
// human-readable instructions and the host files. No Setup APIs or backups.
function uninstall(f, host) {
  const guide = f.cli('status', '--host', host).recoveryGuide;
  assert.equal(guide, path.join(f.paths.recovery, host + '.md'));
  assert.equal(path.relative(f.root, f.plugin).startsWith('..'), false);
  assert.ok(!fs.existsSync(path.join(f.plugin, 'hooks/uninstall.js')));
  fs.rmSync(f.plugin, { recursive: true });
  assert.equal(fs.existsSync(f.plugin), false);
  assert.deepEqual(fs.readdirSync(f.paths.recovery), [host + '.md']);
  const remaining = fs.readdirSync(f.paths.dir, { recursive: true, withFileTypes: true }).filter(e => e.isFile());
  assert.ok(remaining.every(e => e.name === 'state.json' || e.name.endsWith('.md')));
  const text = read(guide);
  assert.match(text, /After removal, close the host/);
  assert.match(text, /differs from the installed value, do not overwrite/);
  assert.match(text, /Only after all references are removed/);
  assert.match(text, /verify the settings in a new session/);
  assert.doesNotMatch(text, /PRIVATE_TOKEN|api_key|Bearer|node .*\.js|uninstall hook/);
  return text;
}

for (const previous of ['개인 에이전트', undefined]) {
  test('after uninstall, restore the ' + (previous ? 'previous' : 'absent') + ' Claude agent using only the guide', t => {
    const f = installedSetup(t, 'claude');
    const original = { ...JSON.parse(read(f.settings)), ...(previous && { agent: previous }), other: { agent: 'untouched' } };
    fs.writeFileSync(f.settings, JSON.stringify(original));
    f.apply('claude', '--select', 'claude.agent', ...(previous ? ['--replace'] : []));
    const guide = uninstall(f, 'claude');
    const [, config, key, action, installed] = /^- (.+) → (\w+): (.+)\. Installed: (.+)\.$/m.exec(guide);
    const current = JSON.parse(read(config));
    assert.equal(current[key], JSON.parse(installed));
    if (action === 'Delete this newly added key') delete current[key];
    else current[key] = JSON.parse(/^Restore the previous value (.+)$/.exec(action)[1]);
    fs.writeFileSync(config, JSON.stringify(current));
    assert.deepEqual(JSON.parse(read(f.settings)), original);
  });
}

test('after uninstall, the guide restores an exact original Codex path without touching a profile, comments or credentials', t => {
  const f = installedSetup(t, 'codex');
  const previous = path.join(f.home, '기존 instructions.md');
  fs.writeFileSync(previous, 'private instructions');
  const original = 'model_instructions_file = ' + JSON.stringify(previous) + ' # my file\r\n' +
    'api_key = "PRIVATE_TOKEN"\r\n' + read(f.config) + '[profiles.other]\nmodel_instructions_file = "profile.md"\n';
  fs.writeFileSync(f.config, original);
  f.apply('codex', '--select', 'codex.prompt', '--replace');
  const guide = uninstall(f, 'codex');
  const [, config, value, installed] = /^- (.+) → model_instructions_file: Restore the previous value (.+)\. Installed: (.+)\.$/m.exec(guide);
  const [, file, expected] = /^- (.+) — ([a-f0-9]{64})$/m.exec(guide);
  assert.equal(JSON.parse(installed), file);
  assert.equal(JSON.parse(value), previous);
  const reference = 'model_instructions_file = ' + installed;
  assert.ok(read(config).startsWith(reference));
  fs.writeFileSync(config, read(config).replace(reference, 'model_instructions_file = ' + value));
  assert.equal(read(config), original);
  assert.equal(hash(file), expected);
  fs.unlinkSync(file);
  assert.equal(read(previous), 'private instructions');
  assert.equal(fs.existsSync(file), false);
});

test('manual provider removal precedes agent cleanup and keeps the default, other providers and secrets', t => {
  const f = installedSetup(t, 'antigravity');
  const original = { agents: { defaultProvider: 'native', providers: { native: { token: 'PRIVATE_TOKEN' } } } };
  const config = path.join(f.env.PASEO_DIR, 'config.json');
  fs.writeFileSync(config, JSON.stringify(original));
  f.apply('antigravity', '--select', 'antigravity.agent', 'antigravity.paseo');
  const guide = uninstall(f, 'antigravity');
  const [, settings, keys, expected] = /^- (.+) → ([\w.-]+): Delete this newly added key\. Installed: .*Expected object: (.+)\.$/m.exec(guide);
  const [, file, digest] = /^- (.+) — ([a-f0-9]{64})$/m.exec(guide);
  assert.ok(guide.indexOf(keys) < guide.indexOf(file));
  assert.ok(fs.existsSync(file));
  const current = JSON.parse(read(settings));
  const names = keys.split('.');
  const provider = names.pop();
  const parent = names.reduce((value, name) => value[name], current);
  assert.deepEqual(parent[provider], JSON.parse(expected));
  delete parent[provider];
  fs.writeFileSync(settings, JSON.stringify(current));
  assert.deepEqual(JSON.parse(read(config)), original);
  assert.equal(hash(file), digest);
  fs.unlinkSync(file);
  assert.equal(fs.existsSync(file), false);
});
