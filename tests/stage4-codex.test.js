'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { installedSetup, codexConfig } = require('./helpers/stage4-fixture');
const { sha256 } = require('../plugins/emeth-discipline/lib/setup/contracts');
const { getHostAdapter } = require('../plugins/emeth-discipline/lib/setup/hosts');
const host = 'codex';
const prompt = 'codex.prompt';
const choice = ['--host', host, '--select', prompt];
const read = file => fs.readFileSync(file, 'utf8');

function homeRelative(f, file) {
  const native = process.platform === 'win32' ? os.userInfo().homedir : f.home;
  const relative = path.relative(native, file);
  return path.isAbsolute(relative) ? file : '~/' + relative.split(path.sep).join('/');
}

test('approval installs only the lightweight global prompt and restore removes only that selection', t => {
  const f = installedSetup(t, host);
  const original = '\uFEFF# personal settings\r\nmodel = "my-model"\r\ndeveloper_instructions = "stay"\r\n' +
    'model_reasoning_effort = "medium"\r\n[features]\r\nweb_search_request = true\r\n' +
    '[mcp_servers.extra]\r\ncommand = "PRIVATE_TOKEN"\r\n[profiles.work]\r\nmodel_instructions_file = "work.md"\r\n' +
    read(f.config).replaceAll('\n', '\r\n');
  fs.writeFileSync(f.config, original);
  const approved = f.cli('plan', ...choice);
  assert.match(approved.planDigest || '', /^[a-f0-9]{64}$/, JSON.stringify(approved));
  assert.deepEqual(approved.selectedIds, [prompt]);
  assert.equal(approved.changes.length, 2);
  const setting = approved.changes.find(change => change.file === f.config);
  assert.deepEqual(setting.key, ['model_instructions_file']);
  assert.equal(setting.originallyExisted, false);
  const managed = setting.after;
  assert.ok(path.isAbsolute(managed));
  assert.doesNotMatch(managed, /plugins[\\/]cache/);
  assert.equal(fs.existsSync(managed), false);
  assert.equal(read(f.config), original);
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);

  assert.equal(f.cli('apply', ...choice, '--expect', approved.planDigest).status, 'applied-pending-session');
  const config = read(f.config);
  const reference = 'model_instructions_file = ' + JSON.stringify(managed) + '\r\n';
  // Only a top-level key may change. A profile override is not a replacement target.
  assert.ok(config.indexOf(reference) >= 0 && config.indexOf(reference) < config.indexOf('[features]'));
  assert.equal(config.replace(reference, ''), original);
  const body = read(managed).replaceAll('\r\n', '\n').trim();
  assert.equal(body, read(path.join(f.plugin, 'skills/setup/assets/codex.md')).replaceAll('\r\n', '\n').trim());
  const status = f.cli('status', '--host', host);
  assert.equal(status.status, 'applied-pending-session');
  assert.deepEqual(status.selectedIds, [prompt]);
  assert.match(read(status.recoveryGuide), /model_instructions_file/);
  assert.equal(f.apply(host, '--select', prompt).status, 'unchanged');
  assert.equal(f.cli('restore', '--host', host).status, 'applied-pending-session');
  assert.equal(read(f.config), original);
  assert.equal(fs.existsSync(managed), false);
  assert.deepEqual(f.cli('status', '--host', host).selectedIds, []);
});

test('an existing prompt needs explicit replacement; approval cannot be reused after drift', t => {
  const f = installedSetup(t, host);
  const personal = path.join(f.env.CODEX_HOME, 'mine.md');
  fs.writeFileSync(personal, 'PRIVATE_TOKEN');
  const before = 'model_instructions_file = "mine.md" # keep\n' + read(f.config);
  fs.writeFileSync(f.config, before);
  assert.equal(f.cli('plan', ...choice).reason, 'replacement-required');
  const replacement = [...choice, '--replace', prompt];
  const plan = f.cli('plan', ...replacement);
  assert.ok(plan.planDigest);
  assert.equal(read(f.config), before);
  const edited = '# recent change\n' + before;
  fs.writeFileSync(f.config, edited);
  assert.equal(f.cli('apply', ...replacement, '--expect', plan.planDigest).reason, 'replan');
  assert.equal(read(f.config), edited);
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);

  f.apply(host, '--select', prompt, '--replace', prompt);
  assert.doesNotMatch(read(f.config), /"mine\.md"/);
  assert.equal(f.cli('restore', ...choice).status, 'applied-pending-session');
  assert.equal(read(f.config), edited);
  assert.equal(read(personal), 'PRIVATE_TOKEN');
});

test('restore detects a user-edited prompt and release keeps the edit', t => {
  const f = installedSetup(t, host);
  const plan = f.cli('plan', ...choice);
  assert.ok(plan.planDigest);
  f.cli('apply', ...choice, '--expect', plan.planDigest);
  const managed = plan.changes.find(change => change.file === f.config).after;
  const config = read(f.config);
  fs.writeFileSync(managed, 'personal edits');
  assert.equal(f.cli('status', '--host', host).status, 'conflict');
  assert.equal(f.cli('restore', ...choice).status, 'conflict');
  assert.equal(read(f.config), config);
  assert.equal(read(managed), 'personal edits');
  f.cli('restore', ...choice, '--release', prompt);
  assert.equal(read(managed), 'personal edits');
  assert.deepEqual(f.cli('status', '--host', host).selectedIds, []);
});

test('only the approved prompt can be installed and only a fresh matching session verifies it', t => {
  const f = installedSetup(t, host);
  const asset = path.join(f.plugin, 'skills/setup/assets/codex.md');
  const source = read(asset);
  const plan = f.cli('plan', ...choice);
  const original = read(f.config);
  fs.appendFileSync(asset, 'unapproved');
  assert.equal(f.cli('inspect', '--host', host).supported, false);
  assert.equal(f.cli('apply', ...choice, '--expect', plan.planDigest).status, 'conflict');
  assert.equal(read(f.config), original);
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
  fs.writeFileSync(asset, source);
  f.apply(host, '--select', prompt);
  const verify = (session, baseInstructionsHash) => getHostAdapter(host).verify({
    ...f.options, runtime: { codex: { session, baseInstructionsHash } },
  }).status;
  const hash = sha256(source.trim());
  assert.equal(verify('new', hash), 'verified');
  assert.equal(verify('resume', hash), 'applied-pending-session');
  assert.equal(verify('new', sha256('caller override')), 'applied-pending-session');
});

test('interrupted restore cannot reconnect instructions edited after the reference was removed', t => {
  const f = installedSetup(t, host);
  const original = read(f.config);
  f.apply(host, '--select', prompt);
  f.interruptApply(f.config, '--host', host, '--deselect', prompt);
  assert.equal(read(f.config), original);
  const { file } = f.targets(host).prompt[0];
  fs.writeFileSync(file, 'my change');
  assert.equal(f.cli('restore', '--host', host).status, 'recovery-needed');
  assert.equal(read(f.config), original);
  assert.equal(f.cli('restore', '--host', host, '--release').status, 'applied-pending-session');
  assert.equal(read(f.config), original);
  assert.equal(read(file), 'my change');
  assert.deepEqual(f.cli('status', '--host', host).selectedIds, []);
});

test('Codex rollback cannot reconnect a missing custom prompt during an interrupted replacement', t => {
  const f = installedSetup(t, host);
  const personal = path.join(f.home, 'personal.md');
  const original = 'model_instructions_file = ' + JSON.stringify(homeRelative(f, personal)) + '\n' + read(f.config);
  fs.writeFileSync(personal, 'original');
  fs.writeFileSync(f.config, original);
  f.interruptApply(f.config, ...choice, '--replace', prompt);
  const installed = read(f.config);
  const managed = f.targets(host).prompt[0].file;
  fs.unlinkSync(personal);
  assert.equal(f.cli('restore', '--host', host).status, 'recovery-needed');
  assert.equal(read(f.config), installed);
  assert.ok(fs.existsSync(managed));
  fs.writeFileSync(personal, 'repaired');
  assert.equal(f.cli('restore', '--host', host).status, 'rolled-back');
  assert.equal(read(f.config), original);
  assert.ok(!fs.existsSync(managed));
});

for (const reason of ['referenced', 'uncheckable', 'home-relative']) {
  test('Codex reuses only a pristine retained file after resolving the profile: ' + reason, t => {
    const f = installedSetup(t, host);
    const original = read(f.config);
    const file = f.apply(host, '--select', prompt).changes.find(change => change.kind === 'toml').after;
    const profile = path.join(f.env.CODEX_HOME, 'other.config.toml');
    const ref = reason === 'home-relative' ? homeRelative(f, file) : file;
    fs.writeFileSync(profile, reason === 'uncheckable' ? 'bad =' : 'model_instructions_file = ' + JSON.stringify(ref));
    const body = read(file);
    assert.deepEqual(f.cli('restore', '--host', host).retained, [file]);
    assert.deepEqual(f.cli('status', '--host', host).selectedIds, []);
    assert.ok(!f.cli('plan', ...choice, '--replace').planDigest);
    fs.writeFileSync(profile, 'model = "another"');
    assert.equal(f.cli('inspect', '--host', host).items[0].supported, true);
    const preview = f.cli('plan', ...choice);
    assert.ok(preview.planDigest);
    fs.writeFileSync(profile, 'model_instructions_file = ' + JSON.stringify(file));
    assert.equal(f.cli('apply', ...choice, '--expect', preview.planDigest).status, 'conflict');
    assert.equal(read(f.config), original);
    fs.unlinkSync(profile);
    fs.writeFileSync(file, 'personal revision');
    assert.ok(!f.cli('plan', ...choice, '--replace').planDigest);
    assert.equal(read(file), 'personal revision');
    fs.writeFileSync(file, body);
    f.apply(host, '--select', prompt);
    assert.equal(read(file), body);
    assert.equal(f.cli('restore', '--host', host).status, 'applied-pending-session');
    assert.ok(!fs.existsSync(file));
    assert.equal(read(f.config), original);
  });
}

test('Codex does not adopt an untracked prompt even when the bytes match the candidate', t => {
  const f = installedSetup(t, host);
  const file = f.targets(host).prompt[0].file;
  fs.mkdirSync(path.dirname(file));
  const content = read(path.join(f.plugin, 'skills/setup/assets/codex.md'));
  fs.writeFileSync(file, content);
  assert.equal(f.cli('plan', ...choice, '--replace').reason, 'user-owned');
  assert.equal(read(file), content);
});

test('a shared destination becomes available in another Codex home only after the first home releases it', t => {
  const first = installedSetup(t, host);
  const other = installedSetup(t, host);
  other.env.EMETH_SETUP_DIR = first.env.EMETH_SETUP_DIR;
  const original = read(other.config);
  const file = first.apply(host, '--select', prompt).changes.find(x => x.kind === 'toml').after;
  const profile = path.join(first.env.CODEX_HOME, 'review.config.toml');
  fs.writeFileSync(profile, 'model_instructions_file = ' + JSON.stringify(file));
  first.cli('restore', '--host', host);
  fs.unlinkSync(file);
  const check = () => other.cli('inspect', '--host', host).items[0].supported;
  assert.equal(check(), false);
  assert.equal(other.cli('plan', ...choice, '--replace').reason, 'already-owned');
  assert.equal(read(other.config), original);
  fs.unlinkSync(profile);
  first.apply(host, '--select', prompt);
  first.cli('restore', '--host', host);
  assert.equal(check(), true);
  other.apply(host, '--select', prompt);
  other.cli('restore', '--host', host);
  assert.equal(read(other.config), original);
  assert.ok(!fs.existsSync(file));
});

for (const scenario of ['relative', 'unrelated', 'invalid TOML', 'unreadable']) {
  test('restore checks a separate Codex profile without editing it: ' + scenario, t => {
    const f = installedSetup(t, host);
    const original = read(f.config);
    const { file } = f.targets(host).prompt[0];
    f.apply(host, '--select', prompt);
    const profile = path.join(f.env.CODEX_HOME, 'deep_review-2.config.toml');
    const relative = path.relative(f.env.CODEX_HOME, file);
    const setting = 'model_instructions_file = ' + JSON.stringify(relative) + '\n';
    if (scenario === 'unreadable') fs.mkdirSync(profile);
    else fs.writeFileSync(profile, scenario === 'relative' ? setting : scenario === 'invalid TOML'
      ? 'model_instructions_file = "unfinished' : 'model_instructions_file = "other/codex.md"\n[unrelated]\n' + setting);
    const before = scenario === 'unreadable' ? null : read(profile);
    const result = f.cli('restore', '--host', host);
    assert.equal(result.status, 'applied-pending-session');
    assert.equal(read(f.config), original);
    assert.equal(fs.existsSync(file), scenario !== 'unrelated');
    assert.deepEqual(result.retained, scenario === 'unrelated' ? [] : [file]);
    if (scenario === 'invalid TOML' || scenario === 'unreadable') assert.match(result.notice, /could not be checked/);
    if (before === null) assert.ok(fs.statSync(profile).isDirectory());
    else assert.equal(read(profile), before);
  });
}

test('Codex checks the actual command index of the Rules hook independently of work records', t => {
  const f = installedSetup(t, host);
  const file = path.join(f.plugin, 'hooks/codex-hooks.json');
  const hooks = JSON.parse(read(file));
  const groups = hooks.hooks.SessionStart;
  groups[0].hooks.unshift(groups.pop().hooks[0]);
  fs.writeFileSync(file, JSON.stringify(hooks));
  const registration = codexConfig(f.plugin, '0:1');
  const records = '[hooks.state."emeth-discipline@emeth-discipline:hooks/codex-hooks.json:session_start:0:0"]\nenabled = false\n';
  fs.writeFileSync(f.config, registration + records);
  const plan = f.cli('plan', ...choice);
  assert.ok(plan.planDigest);
  fs.writeFileSync(f.config, registration + 'enabled = false\n' + records);
  assert.equal(f.cli('inspect', '--host', host).supported, false);
  assert.equal(f.cli('apply', ...choice, '--expect', plan.planDigest).status, 'unsupported');
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});
