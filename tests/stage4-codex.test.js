'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const test = require('node:test');
const { installedSetup, codexConfig } = require('./helpers/stage4-fixture');
const { hostKey, targetKey, setupPaths, sha256 } = require('../plugins/emeth-discipline/lib/setup/contracts');
const { inspectHost, getHostAdapter } = require('../plugins/emeth-discipline/lib/setup/hosts');
const { createPlan } = require('../plugins/emeth-discipline/lib/setup/plan');
const { applyPlan } = require('../plugins/emeth-discipline/lib/setup/state');

const host = 'codex';
const prompt = 'codex.prompt';
const choice = ['--host', host, '--select', prompt];
const read = file => fs.readFileSync(file, 'utf8');

function homeRelative(f, file) {
  const native = process.platform === 'win32' ? os.userInfo().homedir : f.home;
  const relative = path.relative(native, file);
  return path.isAbsolute(relative) ? file : '~/' + relative.split(path.sep).join('/');
}

test('Setup offers Codex alongside the other hosts and only offers the system prompt on Codex', t => {
  const f = installedSetup(t, 'all');
  const hosts = ['antigravity', 'claude', 'codex'];
  assert.deepEqual(f.cli('inspect', '--host', 'all', '--discover').hosts.map(h => h.host).sort(), hosts);
  const status = f.cli('status');
  assert.deepEqual(status.hosts.map(h => h.host).sort(), hosts);
  assert.doesNotMatch(status.notice || '', /does not manage Codex/);
  assert.deepEqual(f.cli(), status);
  const report = f.cli('inspect', '--host', host);
  assert.equal(report.supported, true);
  assert.deepEqual(report.items.map(item => [item.id, item.supported]), [[prompt, true]]);
  assert.equal(f.cli('plan', '--host', host, '--select', 'claude.no-glob').status, 'unsupported');
  const measurement = f.cli('measure', ...choice);
  assert.equal(measurement.reason, 'no-isolated-renderer');
  assert.equal(measurement.savedCharacters, undefined);
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});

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
  assert.equal(body.length, 1087);
  assert.equal(sha256(body), '8ee74b5b3d0aa7eda035a692b896a5768cdea67694dba8437d87643bdc5707cc');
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

test('diagnostics and declined selections never create settings or Setup state under default paths', t => {
  const f = installedSetup(t, host);
  delete f.env.CODEX_HOME;
  delete f.env.EMETH_SETUP_DIR;
  fs.unlinkSync(f.config);
  const { dir } = setupPaths(f.options);
  if (process.platform === 'win32') assert.equal(dir, path.join(f.env.APPDATA, 'emeth', 'setup'));
  assert.equal(f.cli('inspect', '--host', host).supported, false);
  assert.equal(f.cli('plan', ...choice).status, 'unsupported');
  assert.equal(f.cli('apply', ...choice).status, 'unsupported');
  assert.equal(fs.existsSync(f.config), false);
  assert.equal(fs.existsSync(dir), false);
});

test('an active Codex session does not substitute for enabled hooks and a valid user configuration', t => {
  const f = installedSetup(t, host);
  const config = read(f.config);
  const approved = f.cli('plan', ...choice);
  assert.ok(approved.planDigest);
  for (const invalid of [config.replace('enabled = true', 'enabled = false'), 'features.hooks = false\n' + config,
    'model_instructions_file = "a"\nmodel_instructions_file = "b"\n' + config]) {
    fs.writeFileSync(f.config, invalid);
    assert.equal(f.cli('plan', ...choice).planDigest, undefined);
    assert.ok(['unsupported', 'conflict'].includes(f.cli('apply', ...choice, '--expect', approved.planDigest).status));
    assert.equal(read(f.config), invalid);
    assert.deepEqual(fs.readdirSync(f.paths.dir), []);
  }
  fs.writeFileSync(f.config, config);
  fs.unlinkSync(path.join(f.plugin, 'hooks/run.js'));
  assert.equal(f.cli('apply', ...choice, '--expect', approved.planDigest).status, 'unsupported');
  assert.equal(read(f.config), config);
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});

test('a broken Setup store does not let a Codex request overwrite recovery data', t => {
  const f = installedSetup(t, host);
  const config = read(f.config);
  fs.writeFileSync(f.paths.state, '{invalid');
  fs.writeFileSync(f.paths.journal, 'not a journal');
  assert.equal(f.cli('status', '--host', host).status, 'recovery-needed');
  assert.equal(f.cli('plan', ...choice).planDigest, undefined);
  assert.equal(read(f.config), config);
  assert.equal(read(f.paths.state), '{invalid');
  assert.equal(read(f.paths.journal), 'not a journal');
});

test('Codex hook diagnostics check the matching package, not an inherited plugin or a Windows override', t => {
  const f = installedSetup(t, 'all');
  fs.writeFileSync(f.config, codexConfig(f.plugin, '0:0', 'win32'));
  const inspect = () => inspectHost(host, { ...f.options, platform: 'win32' });
  f.env.PLUGIN_ROOT = f.packages.claude;
  assert.equal(inspect().hooks, true);
  assert.equal(inspect().hooksTrusted, 'recorded');
  assert.equal(f.cli('status', '--host', host).maintenance, 'not-selected');
  fs.cpSync(f.plugin, path.join(path.dirname(f.plugin), '99.0.0'), { recursive: true });
  const file = path.join(f.plugin, 'hooks/codex-hooks.json');
  const hooks = JSON.parse(read(file));
  hooks.hooks.SessionStart[0].hooks[0].commandWindows = 'node missing.js';
  fs.writeFileSync(file, JSON.stringify(hooks));
  assert.equal(inspect().hooks, false);
  fs.unlinkSync(path.join(f.plugin, '.codex-plugin/plugin.json'));
  assert.equal(inspect().installed, false);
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

test('a profile can keep a relative alias to the managed file after restoring the global prompt', t => {
  const f = installedSetup(t, host);
  const { file } = f.targets(host).prompt[0];
  const original = read(f.config);
  f.apply(host, '--select', prompt);
  const content = read(file);
  const alias = path.join(f.env.CODEX_HOME, 'alias');
  fs.symlinkSync(path.dirname(file), alias, process.platform === 'win32' ? 'junction' : 'dir');
  const profile = 'profiles = { "work.profile" = { model_instructions_file = "alias/codex.md" } }\n';
  fs.writeFileSync(f.config, profile + read(f.config));
  const result = f.cli('restore', '--host', host);
  assert.deepEqual(result.retained, [file]);
  assert.equal(read(f.config), profile + original);
  assert.equal(read(file), content);
  assert.equal(f.cli('plan', ...choice).reason, 'user-owned');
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

test('Codex release preserves a redirected prompt even if the original path is now unavailable', t => {
  const f = installedSetup(t, host);
  const original = read(f.config);
  const personal = path.join(f.env.CODEX_HOME, 'personal.md');
  fs.writeFileSync(personal, 'old');
  fs.writeFileSync(f.config, 'model_instructions_file = "personal.md"\n' + original);
  f.apply(host, '--select', prompt, '--replace', prompt);
  fs.renameSync(personal, path.join(f.env.CODEX_HOME, 'moved.md'));
  const changed = 'model_instructions_file = "moved.md"\n' + original;
  fs.writeFileSync(f.config, changed);
  assert.equal(f.cli('restore', '--host', host, '--release').status, 'applied-pending-session');
  assert.equal(read(f.config), changed);
  assert.ok(!fs.existsSync(f.targets(host).prompt[0].file));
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

test('Codex does not rely on trust from a different active cache version', t => {
  const f = installedSetup(t, host);
  const preview = f.cli('plan', ...choice);
  const original = read(f.config);
  const local = path.join(path.dirname(f.plugin), 'local');
  fs.cpSync(f.plugin, local, { recursive: true });
  fs.writeFileSync(path.join(local, 'local-revision.txt'), 'local revision');
  assert.equal(f.cli('inspect', '--host', host).supported, false);
  assert.ok(!f.cli('plan', ...choice).planDigest);
  assert.equal(f.cli('apply', ...choice, '--expect', preview.planDigest).status, 'unsupported');
  assert.equal(read(f.config), original);
});

test('Codex reads an existing legacy content receipt but never mints or refreshes one', t => {
  const f = installedSetup(t, host);
  const original = read(f.config);
  const approval = /^trusted_content_hash = "([^"]+)"\n/m;
  const content = original.match(approval)[1];
  const legacy = original.replace(approval, '');
  fs.writeFileSync(f.config, legacy);
  const dir = path.join(f.env.CODEX_HOME, '.hook-trust');
  assert.equal(f.cli('inspect', '--host', host).supported, false);
  assert.ok(!f.cli('plan', ...choice).planDigest);
  assert.equal(fs.existsSync(dir), false);

  const key = createHash('sha256');
  for (const part of [f.config, 'emeth-discipline@emeth-discipline']) {
    const size = Buffer.alloc(8);
    size.writeBigUInt64LE(BigInt(Buffer.byteLength(part)));
    key.update(size).update(part);
  }
  fs.mkdirSync(dir);
  const file = path.join(dir, key.digest('hex'));
  fs.writeFileSync(file, content);
  const plan = f.cli('plan', ...choice);
  assert.ok(plan.planDigest);
  fs.writeFileSync(file, 'another version');
  assert.ok(!f.cli('plan', ...choice).planDigest);
  assert.equal(f.cli('apply', ...choice, '--expect', plan.planDigest).status, 'conflict');
  assert.equal(read(file), 'another version');
  assert.equal(read(f.config), legacy);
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

for (const reselect of [false, true]) test('startup keeps the previously approved Codex prompt until ' +
  (reselect ? 'reselection' : 'restore'), t => {
  const f = installedSetup(t, host);
  const original = 'model_instructions_file = "custom.md"\n' + read(f.config);
  fs.writeFileSync(path.join(f.env.CODEX_HOME, 'custom.md'), 'my custom instructions');
  fs.writeFileSync(f.config, original);
  const previous = 'previous approved body\n';
  const options = { ...f.options, pluginVersion: '0.33.2', adapter: {
    propose: () => ({ items: [{ id: prompt, supported: true, content: previous, compatibility: 'common-base-only' }] }),
  } };
  const request = { host, select: [prompt], replace: [prompt] };
  const { planDigest } = createPlan(request, options);
  assert.equal(applyPlan({ ...request, expect: planDigest }, options).status, 'applied-pending-session');
  assert.ok(!fs.existsSync(f.paths.journal));
  const { file } = f.targets(host).prompt[0];
  const state = read(f.paths.state);
  const response = execFileSync(process.execPath, [path.join(f.plugin, 'hooks/run.js'), '--host', host], {
    cwd: f.home, env: f.env, windowsHide: true, encoding: 'utf8',
    input: JSON.stringify({ hook_event_name: 'SessionStart', source: 'startup', cwd: f.home, session_id: 'upgrade' }),
  });
  assert.match(JSON.parse(response).hookSpecificOutput.additionalContext, /# Rules/);
  assert.equal(read(file), previous);
  assert.equal(read(f.paths.state), state);
  assert.equal(f.cli('status', '--host', host).reason, 'approval-required');
  if (reselect) {
    f.apply(host, '--select', prompt);
    assert.equal(read(file), read(path.join(f.plugin, 'skills/setup/assets/codex.md')));
  }
  assert.equal(f.cli('restore', '--host', host).status, 'applied-pending-session');
  assert.equal(read(f.config), original);
  assert.ok(!fs.existsSync(file));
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
  const record = { file, key: [], kind: 'managed', ids: [prompt], originallyExisted: false, lastAppliedHash: sha256(read(file)) };
  const reference = { file: f.config, key: ['model_instructions_file'], kind: 'toml', ids: [prompt],
    originallyExisted: true, originalValue: 'custom.md', lastAppliedValue: file, lastAppliedHash: sha256(JSON.stringify(file)) };
  fs.writeFileSync(f.config, 'model_instructions_file = ' + JSON.stringify(file) + '\n' + read(f.config));
  const legacy = { host, root, selectedIds: [prompt], targets: { [targetKey(record)]: record, [targetKey(reference)]: reference } };
  fs.writeFileSync(f.paths.state, JSON.stringify({ schemaVersion: 1, hosts: { [key]: legacy }, conflicts: {} }));
  const journal = JSON.stringify({ schemaVersion: 1, host, root, entries: [] });
  fs.writeFileSync(f.paths.journal, journal);
  const config = read(f.config);
  for (const target of ['claude', 'antigravity']) {
    f.apply(target, '--select', target + '.agent');
    assert.equal(f.cli('restore', '--host', target).status, 'applied-pending-session');
  }
  assert.deepEqual(JSON.parse(read(f.paths.state)).hosts, { [key]: legacy });
  assert.equal(read(f.paths.journal), journal);
  assert.equal(read(f.config), config);
  assert.equal(read(file), 'previous instructions');
});
