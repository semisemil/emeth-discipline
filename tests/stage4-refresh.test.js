'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const test = require('node:test');
const { stage4Fixture, installedSetup, codexConfig } = require('./helpers/stage4-fixture');
const { createPlan } = require('../plugins/emeth-discipline/lib/setup/plan');
const { refresh } = require('../plugins/emeth-discipline/lib/setup/refresh');
const { applyPlan, readState, withSetupLock } = require('../plugins/emeth-discipline/lib/setup/state');
const { hostKey, hostRoot, sha256 } = require('../plugins/emeth-discipline/lib/setup/contracts');

const start = { hook_event_name: 'SessionStart', source: 'startup' };
const read = file => fs.readFileSync(file, 'utf8');
const snapshot = (...files) => files.map(file => [read(file), fs.statSync(file, { bigint: true }).mtimeNs]);

// The next startup must run the same version as the in-process retry. An
// older hook correctly declines to refresh targets the retry already advanced.
function upgradeFixture(plugin) {
  const version = JSON.parse(read(path.join(plugin, '.codex-plugin/plugin.json'))).version
    .replace(/\d+$/, patch => String(Number(patch) + 1));
  for (const host of ['codex', 'claude', 'antigravity']) {
    const manifest = path.join(plugin, '.' + host + '-plugin/plugin.json');
    fs.writeFileSync(manifest, JSON.stringify({ ...JSON.parse(read(manifest)), version }));
  }
  return version;
}

// Simulate successive installed payloads, keeping the real planner,
// transaction, conflict ledger and root resolution.
function fixture(t) {
  const f = stage4Fixture(t);
  f.env.ANTIGRAVITY_AGENT = '1';
  const [managed] = f.targets('antigravity').definition;
  const calls = [];
  const adapter = (content, compatibility) => ({
    propose({ ids, env }) {
      calls.push(ids);
      return { hostVersion: env.ANTIGRAVITY_VERSION, items: ids.map(id => ({ id, supported: true, content, compatibility,
        value: id === 'claude.agent' ? 'emeth-discipline:emeth' : 'user-invocable-only' })) };
    },
  });
  const options = { env: f.env, pluginVersion: '1.0.0', adapter: adapter('first') };
  const next = { ...options, pluginVersion: '1.1.0', adapter: adapter('second') };
  function apply(host, ...select) {
    const request = { host, select };
    const plan = createPlan(request, options);
    assert.equal(applyPlan({ ...request, expect: plan.planDigest }, options).status, 'applied-pending-session');
    calls.length = 0;
  }
  return { ...f, apply, next, adapter, calls, options, managed: managed.file,
    entry: host => readState(options).hosts[hostKey(host, hostRoot(host, options))] };
}

test('unselected, child, prompt, resume, compact, stale and unchanged starts do not probe or write', t => {
  const f = fixture(t);
  refresh(start, f.next);
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
  f.apply('antigravity', 'antigravity.agent');
  const current = () => snapshot(f.managed, f.paths.state);
  const baseline = current();
  for (const event of [
    { hook_event_name: 'SubagentStart' }, { hook_event_name: 'UserPromptSubmit' }, { hook_event_name: 'PreInvocation' },
    { ...start, agent_id: 'worker' }, { ...start, source: 'resume' }, { ...start, source: 'compact' },
  ]) refresh(event, f.next);
  refresh(start, { ...f.next, env: { ...f.env, GEMINI_CONFIG_DIR: path.join(f.home, 'other') } });
  refresh(start, { ...f.next, pluginVersion: '0.99.9' });
  refresh(start, f.options);
  assert.deepEqual(current(), baseline);
  assert.deepEqual(f.calls, []);
  const begin = Date.now();
  const result = withSetupLock(() => refresh(start, f.next), f.options);
  assert.ok(Date.now() - begin < 1500);
  assert.equal(result.results[0].deferred, true);
  assert.deepEqual(f.calls, []);
  assert.deepEqual(current(), baseline);
  refresh(start, { ...f.next, adapter: f.adapter('restricted', { toolsRemoved: ['Glob'], permissions: ['write'] }) });
  assert.deepEqual(current(), baseline);
  assert.deepEqual(f.calls, [['antigravity.agent']]);
});

test('only the active host advances and each independent target retries after its own conflict', t => {
  const f = fixture(t);
  f.apply('antigravity', 'antigravity.agent');
  f.apply('claude', 'claude.agent', 'claude.skill.simplify');
  const file = f.targets('claude').agent[0].file;
  const original = read(file);
  const edited = original.replace('emeth-discipline:emeth', 'my-agent');
  fs.writeFileSync(file, edited);
  const other = f.entry('claude');
  refresh(start, f.next);
  assert.equal(read(f.managed), 'second');
  assert.deepEqual(f.entry('claude'), other);
  assert.equal(read(file), edited);
  const antigravity = f.entry('antigravity');
  const env = { ...f.env, ANTIGRAVITY_AGENT: '', CLAUDE_PLUGIN_DATA: f.home };
  const run = () => refresh(start, { ...f.next, env });
  assert.match(run().notice, /claude.agent.*setup status/);
  assert.equal(read(file), edited);
  assert.deepEqual(f.entry('antigravity'), antigravity);
  const targets = () => Object.values(f.entry('claude').targets);
  assert.equal(targets().find(x => x.key[0] === 'agent').pluginVersion, '1.0.0');
  assert.equal(targets().find(x => x.key[1] === 'simplify').pluginVersion, '1.1.0');
  assert.equal(run().notice, undefined);
  fs.writeFileSync(file, original);
  run();
  assert.ok(targets().every(x => x.pluginVersion === '1.1.0'));
  assert.deepEqual(readState(f.options).conflicts, {});
  fs.writeFileSync(file, edited);
  assert.match(run().notice, /claude.agent/);
  assert.equal(run().notice, undefined);
});

test('indistinguishable sessions deduplicate host version and hashes; older plugin caches cannot revert files', t => {
  const f = fixture(t);
  f.apply('antigravity', 'antigravity.agent');
  const run = options => refresh({ hook_event_name: 'SessionStart' }, options);
  f.env.ANTIGRAVITY_VERSION = '1.6.0';
  run(f.next);
  assert.equal(f.entry('antigravity').lastHostVersion, '1.6.0');
  const snapshot1 = snapshot(f.managed, f.paths.state);
  run(f.next);
  run(f.options);
  assert.deepEqual(snapshot(f.managed, f.paths.state), snapshot1);
  assert.equal(f.calls.length, 1);
  f.env.ANTIGRAVITY_VERSION = '1.6.1';
  run(f.next);
  assert.equal(f.entry('antigravity').lastHostVersion, '1.6.1');
  assert.equal(read(f.managed), 'second');
  assert.equal(f.calls.length, 2);
});

function hook(f, event, args = [], entry = 'run.js') {
  const agy = Boolean(event.hookEventName);
  const script = path.join(f.plugin, 'hooks', agy ? 'antigravity.js' : entry);
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], { cwd: f.home, env: f.env, windowsHide: true });
    let output = '', error = '';
    child.stdout.on('data', chunk => { output += chunk; });
    child.stderr.on('data', chunk => { error += chunk; });
    child.on('error', reject);
    child.on('close', code => {
      try {
        assert.equal(code, 0, error);
        const result = JSON.parse(output || '{}');
        resolve((agy ? result.injectSteps?.[0].systemMessage.systemMessage : result.hookSpecificOutput?.additionalContext) || '');
      } catch (err) { reject(err); }
    });
    child.stdin.end(JSON.stringify({ cwd: f.home, ...event }));
  });
}

function codexStartup(f, event, entry) {
  const groups = JSON.parse(read(path.join(f.plugin, 'hooks/codex-hooks.json'))).hooks.SessionStart;
  const prefix = 'node "${PLUGIN_ROOT}/hooks/' + entry + '"';
  const handler = groups.filter(group => group.matcher.split('|').includes('startup'))
    .flatMap(group => group.hooks).find(h => h.command.startsWith(prefix));
  assert.ok(handler, 'registered Codex startup callback: ' + entry);
  assert.equal(handler.commandWindows, handler.command.replace('${PLUGIN_ROOT}/hooks/', '$env:PLUGIN_ROOT\\hooks\\'));
  const args = handler.command.slice(prefix.length).trim().split(/\s+/);
  assert.deepEqual(args, ['--host', 'codex']);
  return hook(f, event, args, entry);
}

for (const marker of ['ANTIGRAVITY_APP_DATA_DIR', 'ANTIGRAVITY_CONVERSATION_ID']) {
  test('registered Codex Rules and work-record callbacks ignore inherited ' + marker, async t => {
    const f = installedSetup(t, 'codex');
    f.env[marker] = marker === 'ANTIGRAVITY_APP_DATA_DIR' ? f.antigravityAppDataDir : 'parent-conversation';
    fs.mkdirSync(path.join(f.home, '.emeth'));
    fs.writeFileSync(path.join(f.home, '.emeth/work-records.json'), '{"schema_version":1,"enabled":true}');
    const event = { ...start, session_id: 'codex' };
    const rules = await codexStartup(f, event, 'run.js');
    const records = await codexStartup(f, event, 'work-records.js');
    assert.match(rules, /codex-reports\.md/);
    assert.doesNotMatch(rules, /Project automatic work records: enabled/);
    assert.match(records, /--code-context 8 --format codex-text/);
    assert.doesNotMatch(records, /Issue store:/);
  });
}

for (const [host, marker] of [
  ['codex'],
  ['codex', 'ANTIGRAVITY_AGENT'], ['codex', 'ANTIGRAVITY_CONVERSATION_ID'],
  ['claude', 'ANTIGRAVITY_AGENT'], ['claude', 'ANTIGRAVITY_CONVERSATION_ID'],
]) test('P2 direct ' + host + ' startup ignores inherited ' + (marker || 'Antigravity directory'), async t => {
  const f = installedSetup(t, 'all');
  f.apply('antigravity', '--select', 'antigravity.agent');
  const file = f.targets('antigravity').definition[0].file;
  const distributed = read(file);
  const state = readState(f.options);
  const entry = Object.values(state.hosts)[0];
  const record = Object.values(entry.targets)[0];
  fs.writeFileSync(file, 'previous agent body');
  record.lastAppliedHash = sha256(read(file));
  record.pluginVersion = entry.lastPluginVersion = '0.32.0';
  fs.writeFileSync(f.paths.state, JSON.stringify(state));
  if (host === 'claude') {
    f.plugin = f.packages.claude;
    f.env.CLAUDE_PLUGIN_ROOT = f.plugin;
    f.env.CLAUDE_PLUGIN_DATA = path.join(f.home, 'claude-data');
    f.env.CLAUDECODE = '1';
  } else f.env.CODEX_THREAD_ID = 'active-codex';
  const event = { ...start, session_id: 'active-' + host, model: host === 'codex' ? 'gpt-6.3-astra' : 'claude' };
  const rules = path.join(f.plugin, 'skills/rules');
  fs.appendFileSync(path.join(rules, host === 'codex' ? 'codex-gpt-6.3-astra.md' : 'claude-code.md'), '\nDirect host rules\n');
  fs.appendFileSync(path.join(rules, 'antigravity.md'), '\nAntigravity rules\n');
  const expected = await hook(f, event);
  assert.match(expected, /Direct host rules/);
  f.env.ANTIGRAVITY_APP_DATA_DIR = f.antigravityAppDataDir;
  if (marker) f.env[marker] = marker === 'ANTIGRAVITY_AGENT' ? '1' : 'inherited-session';
  const before = snapshot(file, f.paths.state);
  const context = await hook(f, event);
  assert.deepEqual({ rules: context === expected, files: snapshot(file, f.paths.state) }, { rules: true, files: before });
  if (host === 'claude') assert.equal(fs.existsSync(path.join(f.env.PLUGIN_DATA, 'rules-files')), false);
  delete f.env.ANTIGRAVITY_APP_DATA_DIR;
  if (marker) delete f.env[marker];
  const agy = await hook(f, { hookEventName: 'SessionStart', conversationId: 'active-agy' });
  assert.match(agy, /Antigravity rules/);
  assert.equal(read(file), distributed);
  assert.notEqual(Object.values(readState(f.options).hosts)[0].lastPluginVersion, '0.32.0');
});

test('R1 Claude startup ignores inherited Codex variables, while Codex leaves the Claude conflict alone', async t => {
  const f = installedSetup(t, 'all');
  f.apply('claude', '--select', 'claude.agent');
  fs.writeFileSync(f.settings, JSON.stringify({ ...JSON.parse(read(f.settings)), agent: 'custom' }));
  const before = snapshot(f.settings, f.config, f.paths.state);
  const codex = await hook(f, { ...start, session_id: 'codex' });
  assert.match(codex, /codex-reports\.md/);
  assert.doesNotMatch(codex, /setup status/);
  assert.deepEqual(snapshot(f.settings, f.config, f.paths.state), before);
  const cache = path.join(f.env.PLUGIN_DATA, 'rules-files');
  const entries = fs.readdirSync(cache);
  assert.equal(entries.length, 1);
  const file = path.join(cache, entries[0]);
  assert.equal(JSON.parse(read(file)).rules, 'codex.md');
  const cached = snapshot(file);
  const claude = { ...f, plugin: f.packages.claude, env: {
    ...f.env, CLAUDE_PLUGIN_ROOT: f.packages.claude, CLAUDE_PLUGIN_DATA: path.join(f.home, 'claude-data'),
    CLAUDECODE: '1', CODEX_THREAD_ID: 'parent',
  } };
  const command = JSON.parse(read(path.join(claude.plugin, 'hooks/claude-hooks.json'))).hooks.SessionStart[0].hooks[0];
  for (const args of [command.args.slice(1), []]) {
    const context = await hook(claude, { ...start, session_id: 'claude' }, args);
    assert.equal(context.includes('claude.agent'), Boolean(args.length), 'warn exactly once');
    assert.match(context, /<rules-refs>\/ui-design\.md/);
    assert.doesNotMatch(context, /codex-reports\.md/);
    assert.deepEqual(snapshot(f.settings, f.config), before.slice(0, 2));
    assert.deepEqual(fs.readdirSync(cache), entries);
    assert.deepEqual(snapshot(file), cached);
  }
});

test('R1 an ambiguous direct hook cannot claim a conflict or refresh either host', async t => {
  const f = installedSetup(t, 'all');
  f.apply('antigravity', '--select', 'antigravity.agent');
  f.apply('claude', '--select', 'claude.agent');
  const managed = f.targets('antigravity').definition[0].file;
  fs.writeFileSync(managed, 'user edit');
  fs.writeFileSync(f.settings, JSON.stringify({ ...JSON.parse(read(f.settings)), agent: 'custom' }));
  const before = snapshot(managed, f.config, f.settings, f.paths.state);
  const generic = { ...f, env: { ...f.env, PLUGIN_ROOT: path.join(f.home, 'parent-plugin') } };
  assert.doesNotMatch(await hook(generic, start), /setup status/);
  f.env.CLAUDE_PLUGIN_ROOT = f.plugin;
  f.env.CLAUDE_PLUGIN_DATA = path.join(f.home, 'other-data');
  const ambiguous = await hook(f, start);
  assert.doesNotMatch(ambiguous, /setup status/);
  assert.deepEqual(snapshot(managed, f.config, f.settings, f.paths.state), before);
  const command = JSON.parse(read(path.join(f.plugin, 'hooks/claude-hooks.json'))).hooks.SessionStart[0].hooks[0];
  const claude = await hook(f, start, command.args.slice(1));
  assert.match(claude, /claude\.agent.*setup status/);
  assert.doesNotMatch(claude, /antigravity\.agent/);
  const afterClaude = snapshot(managed, f.settings, f.paths.state);
  const context = await codexStartup(f, start, 'run.js');
  assert.doesNotMatch(context, /setup status/);
  assert.deepEqual(snapshot(managed, f.settings, f.paths.state), afterClaude);
  const agy = await hook(f, { hookEventName: 'SessionStart', conversationId: 'main' });
  assert.match(agy, /antigravity\.agent.*setup status/);
  assert.match(context, /codex-reports\.md/);
});

test('P2 directory hints alone cannot authorize a refresh', t => {
  const f = fixture(t);
  f.apply('antigravity', 'antigravity.agent');
  const file = f.targets('antigravity').definition[0].file;
  const before = snapshot(file, f.paths.state);
  delete f.env.ANTIGRAVITY_AGENT;
  f.env.ANTIGRAVITY_APP_DATA_DIR = f.antigravityAppDataDir;
  refresh(start, f.next);
  assert.deepEqual(snapshot(file, f.paths.state), before);
  assert.deepEqual(f.calls, []);
});

for (const host of ['codex', 'claude', 'antigravity']) test('P3 ' + host + ' needs Rules to refresh, never refresh to deliver Rules', async t => {
  const f = installedSetup(t, host);
  const agy = host === 'antigravity';
  const event = agy ? { hookEventName: 'SessionStart', conversationId: 'main' } : start;
  f.apply(host, '--select', host === 'codex' ? 'codex.prompt' : host + '.agent');
  const expected = await hook(f, event);
  assert.match(expected, /# Rules/);
  const file = agy ? f.targets(host).definition[0].file : host === 'codex' ? f.config : f.settings;
  fs.writeFileSync(file, 'intervening user edit');
  const before = snapshot(file, f.paths.state);
  const runtime = path.join(f.plugin, 'lib/rules-runtime.js');
  const original = read(runtime);
  fs.writeFileSync(runtime, 'throw Error("Rules unavailable");');
  const failed = spawnSync(process.execPath, [path.join(f.plugin, agy ? 'hooks/antigravity.js' : 'hooks/run.js')], {
    cwd: f.home, env: f.env, input: JSON.stringify({ cwd: f.home, ...event }), encoding: 'utf8', windowsHide: true,
  });
  assert.match(failed.stderr, /Rules unavailable/);
  assert.deepEqual(snapshot(file, f.paths.state), before);
  assert.equal(failed.status, 1);
  assert.doesNotMatch(failed.stdout, /setup status/);
  fs.writeFileSync(runtime, original);
  fs.writeFileSync(path.join(f.plugin, 'lib/setup/refresh.js'), 'throw Error("Setup unavailable");');
  assert.equal(await hook(f, event), expected);
  assert.deepEqual(snapshot(file, f.paths.state), before);
});

for (const [host, id, invalid] of [
  ['codex', 'codex.prompt', 'model_instructions_file = "unfinished'],
  ['claude', 'claude.agent', '{"agent": "unfinished"'],
  ['claude', 'claude.skill.simplify', '{"skillOverrides":[]}'],
  ['antigravity', 'antigravity.paseo', '{"agents":[]}'],
]) test('B5 ' + host + ' warns once for an invalid owned setting: ' + invalid.trim(), async t => {
  const f = installedSetup(t, host);
  const agy = host === 'antigravity';
  const event = agy ? { hookEventName: 'SessionStart', conversationId: 'main' } : start;
  f.apply(host, '--select', ...(agy ? ['antigravity.agent', id] : [id]));
  const file = agy ? f.targets(host).provider[0].file : host === 'codex' ? f.config : f.settings;
  const original = read(file);
  const status = () => f.cli('status', '--host', host);
  fs.writeFileSync(file, invalid);
  const before = snapshot(file);
  const state = snapshot(f.paths.state);
  const observed = status();
  assert.deepEqual([observed.status, observed.conflicts], ['conflict', [id]]);
  assert.deepEqual(snapshot(f.paths.state), state, 'status must not claim the startup notice');
  const prompts = await Promise.all([hook(f, event), hook(f, event), hook(f, event)]);
  assert.ok(prompts.every(text => text.includes('# Rules') && !text.includes(invalid.trim())));
  const report = status();
  const conflicts = Object.values(readState(f.options).conflicts).map(item => item.id);
  assert.deepEqual({
    warnings: prompts.filter(text => text.includes('setup status')).length,
    persisted: conflicts, status: report.status, conflicts: report.conflicts,
  }, { warnings: 1, persisted: [id], status: 'conflict', conflicts: [id] });
  const pluginVersion = upgradeFixture(f.plugin);
  // Codex looks up the exact version of the running plugin in its cache.
  if (host === 'codex') fs.cpSync(f.plugin, path.join(path.dirname(f.plugin), pluginVersion), { recursive: true });
  const retry = refresh(start, { ...f.options, pluginVersion });
  assert.equal(retry.results.find(r => r.ids.includes(id)).status, 'conflict');
  assert.equal(retry.notice, undefined);
  assert.doesNotMatch(await hook(f, event), /setup status/);
  assert.deepEqual(snapshot(file), before);
  fs.writeFileSync(file, original);
  if (host === 'codex') {
    assert.equal(status().supported, false, 'a package upgrade needs fresh trust');
    const upgraded = codexConfig(path.join(path.dirname(f.plugin), pluginVersion));
    const contentApproval = /^trusted_content_hash = .*$/m;
    fs.writeFileSync(file, original.replace(contentApproval, upgraded.match(contentApproval)[0]));
  }
  const fixed = status();
  assert.deepEqual([fixed.status, fixed.conflicts], ['applied-pending-session', []]);
  assert.doesNotMatch(await hook(f, event), /setup status/);
  assert.deepEqual(readState(f.options).conflicts, {});
  assert.equal(status().status, 'applied-pending-session');
  fs.writeFileSync(file, invalid);
  assert.match(await hook(f, event), /setup status/);
  assert.doesNotMatch(await hook(f, event), /setup status/);
  assert.equal(read(file), invalid);
});

test('B5 an unreadable Paseo file does not block refresh of the separate agent definition', t => {
  const f = fixture(t);
  f.env.ANTIGRAVITY_AGENT = '1';
  f.apply('antigravity', 'antigravity.agent', 'antigravity.paseo');
  const { definition, provider } = f.targets('antigravity');
  const current = read(provider[0].file);
  fs.writeFileSync(provider[0].file, Buffer.from([0xff, 0xfe, 0x41]));
  const result = refresh(start, f.next);
  assert.equal(read(definition[0].file), 'second');
  assert.match(result.notice, /antigravity.paseo.*setup status/);
  assert.deepEqual(fs.readFileSync(provider[0].file), Buffer.from([0xff, 0xfe, 0x41]));
  assert.equal(refresh(start, f.next).notice, undefined);
  fs.writeFileSync(provider[0].file, current);
  refresh(start, f.next);
  assert.deepEqual(readState(f.options).conflicts, {});
});

test('concurrent installed hooks claim one warning, preserve edits through upgrades and reset after resolution', async t => {
  const f = installedSetup(t, 'antigravity');
  f.apply('antigravity', '--select', 'antigravity.agent');
  const file = f.targets('antigravity').definition[0].file;
  const original = read(file);
  fs.writeFileSync(file, 'private user content');
  const event = { hookEventName: 'SessionStart', conversationId: 'concurrent' };
  const prompts = await Promise.all([hook(f, event), hook(f, event), hook(f, event)]);
  assert.equal(prompts.filter(text => text.includes('setup status')).length, 1);
  assert.ok(prompts.every(text => text.includes('# Rules') && !text.includes('private user content')));
  upgradeFixture(f.plugin);
  const before = snapshot(file, f.paths.state);
  assert.doesNotMatch(await hook(f, event), /setup status/);
  assert.deepEqual(snapshot(file, f.paths.state), before);
  assert.equal(read(file), 'private user content');
  assert.deepEqual(f.cli('status', '--host', 'antigravity').conflicts, ['antigravity.agent']);
  fs.writeFileSync(file, original);
  assert.doesNotMatch(await hook(f, event), /setup status/);
  fs.writeFileSync(file, 'second edit');
  assert.match(await hook(f, event), /antigravity.agent.*setup status/);
  assert.doesNotMatch(await hook(f, event), /setup status/);
});

test('Antigravity child and prompt translation never refreshes, and Setup errors never suppress Rules', async t => {
  const f = installedSetup(t, 'antigravity');
  f.apply('antigravity', '--select', 'antigravity.agent');
  const file = f.targets('antigravity').definition[0].file;
  fs.writeFileSync(file, 'edited');
  const event = { hookEventName: 'SessionStart', rootConversationId: 'main', conversationId: 'main' };
  const before = snapshot(file, f.paths.state);
  const child = await hook(f, { ...event, conversationId: 'child' });
  assert.match(child, /# Rules/);
  assert.doesNotMatch(child, /Next-step skills|setup status/);
  for (const source of ['resume', 'compact']) assert.doesNotMatch(await hook(f, { ...event, source }), /setup status/);
  await hook(f, { ...event, hookEventName: 'PreInvocation', invocationNum: 0, lastUserInput: 'Hello' });
  assert.deepEqual(snapshot(file, f.paths.state), before);
  assert.match(await hook(f, event), /antigravity.agent.*setup status/);
  fs.writeFileSync(f.paths.state, '{corrupt');
  for (const input of [event, start]) assert.match(await hook(f, input), /# Rules/);
  fs.writeFileSync(path.join(f.plugin, 'lib/setup/refresh.js'), 'throw Error("PRIVATE_TOKEN")');
  for (const input of [event, start]) {
    const text = await hook(f, input);
    assert.match(text, /# Rules/);
    assert.doesNotMatch(text, /PRIVATE_TOKEN|setup status/);
  }
  assert.equal(read(file), 'edited');
  assert.equal(read(f.paths.state), '{corrupt');
});
