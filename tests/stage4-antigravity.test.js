'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { parse } = require('yaml');
const { stage4Fixture, installedSetup } = require('./helpers/stage4-fixture');
const { sha256, targetsFor } = require('../plugins/emeth-discipline/lib/setup/contracts');
const { createPlan } = require('../plugins/emeth-discipline/lib/setup/plan');
const { applyPlan, restoreSelections } = require('../plugins/emeth-discipline/lib/setup/state');
const { getHostAdapter, normalizeHostOptions, inspectHost, createHostPlanAdapter } = require('../plugins/emeth-discipline/lib/setup/hosts');

const host = 'antigravity';
const agent = 'antigravity.agent';
const paseo = 'antigravity.paseo';
const plugin = path.resolve(__dirname, '../plugins/emeth-discipline');
const hash = 'abcb5b260aaff3e25b6b5ed2b2a2700a6114c597c876ab1ceaa9379c359bee25';
const provider = { extends: 'acp', label: 'Antigravity · Emeth (실험)', command: ['agy', 'acp', '--agent', 'emeth'] };
const read = file => fs.readFileSync(file, 'utf8');
const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2));

function fixture(t, override = false) {
  const f = stage4Fixture(t);
  f.env.PATH = f.home;
  f.env.ANTIGRAVITY_VERSION = '1.5.31';
  if (override) {
    f.env.PASEO_CONFIG_DIR = path.join(f.home, 'paseo-profile');
    fs.mkdirSync(f.env.PASEO_CONFIG_DIR);
  }
  const executable = path.join(f.home, process.platform === 'win32' ? 'agy.exe' : 'agy');
  fs.writeFileSync(executable, '', { mode: 0o755 });
  const dir = path.join(f.env.GEMINI_CONFIG_DIR, 'plugins/emeth-discipline');
  fs.cpSync(plugin, dir, { recursive: true });
  const options = normalizeHostOptions(host, f.options);
  options.adapter = createHostPlanAdapter(host, options);
  const targets = targetsFor(host, options);
  const config = targets.provider[0].file;
  const definition = targets.definition[0].file;
  const original = { agents: { defaultProvider: 'antigravity', providers: {
    antigravity: { extends: 'acp', command: ['agy', 'acp'] }, custom: { token: 'DO_NOT_ECHO' },
  } }, user: 'keep' };
  write(config, original);
  function apply(select) {
    const choice = { host, select };
    const plan = createPlan(choice, options);
    assert.ok(plan.planDigest, JSON.stringify(plan));
    return applyPlan({ ...choice, expect: plan.planDigest }, options);
  }
  return { ...f, options, original, dir, executable, config, definition, apply,
    inspect: () => inspectHost(host, options), read: () => JSON.parse(read(config)),
    verify: extra => getHostAdapter(host).verify({ ...options, ...extra }) };
}

test('B3 Antigravity requires its own global package even in a live session', t => {
  const f = fixture(t);
  f.options.env.ANTIGRAVITY_AGENT = '1';
  f.options.env.PLUGIN_ROOT = plugin;
  fs.unlinkSync(path.join(f.dir, '.antigravity-plugin/plugin.json'));
  assert.equal(f.inspect().supported, false);
  assert.equal(createPlan({ host, select: [agent] }, f.options).status, 'unsupported');
});

test('Antigravity without CLI or Emeth startup hook does not offer minimal instructions alone', t => {
  const f = fixture(t);
  assert.equal(f.inspect().supported, true);
  const settings = path.join(f.env.GEMINI_CONFIG_DIR, 'config.json');
  write(settings, { plugins: { 'emeth-discipline': { enabled: false } } });
  assert.equal(f.inspect().supported, false);
  assert.equal(createPlan({ host, select: [agent] }, f.options).status, 'unsupported');
  fs.unlinkSync(settings);
  fs.unlinkSync(f.executable);
  assert.equal(f.inspect().reason, 'host-not-found');
  assert.equal(createPlan({ host, select: [agent] }, f.options).status, 'unsupported');
  f.options.env.ANTIGRAVITY_APP_DATA_DIR = f.antigravityAppDataDir;
  assert.equal(f.inspect().reason, 'host-not-found', 'an app data path alone does not launch agy');
  f.options.env.ANTIGRAVITY_AGENT = '1';
  fs.unlinkSync(path.join(f.dir, 'hooks/antigravity.js'));
  assert.equal(f.inspect().reason, 'emeth-hooks-unavailable');
  assert.equal(createPlan({ host, select: [agent, paseo] }, f.options).status, 'unsupported');
  assert.equal(fs.existsSync(f.definition), false);
  assert.deepEqual(f.read(), f.original);
});

test('experimental global main agent matches the approved schedule variant; disclose nine ACP losses before selection', t => {
  const f = fixture(t);
  const facts = f.inspect();
  assert.equal(facts.experimental, true);
  assert.equal(facts.acp.versionMatches, true);
  assert.equal(facts.acp.count, 9);
  assert.deepEqual(facts.acp.missingCommands.sort(), ['goal', 'compact', 'browser', 'teamwork', 'boost',
    'agy-customizations', 'antigravity-guide', 'run-workflow', 'swarm'].sort());
  assert.match(facts.acp.reason, /does not verify scheduling/);
  assert.match(facts.items[0].impact, /default tools/);
  assert.doesNotMatch(JSON.stringify(facts), /DO_NOT_ECHO/);
  assert.equal(fs.existsSync(f.definition), false);
  assert.equal(createPlan({ host, select: [paseo] }, f.options).reason, 'missing-dependency');
  assert.equal(f.apply([agent]).status, 'applied-pending-session');
  assert.equal(f.definition, path.join(f.home, '.gemini/config/agents/emeth.md'));
  const [, frontmatter, body] = read(f.definition).split('---');
  assert.deepEqual(parse(frontmatter), {
    name: 'emeth', description: 'General-purpose coding agent.',
    mainAgent: true, subagent: false, excludeDefaultComponents: true,
    tools: ['schedule', 'read_file', 'write_file', 'edit_file', 'run_command', 'manage_task',
      'ask_question', 'search_web', 'invoke_subagent', 'manage_subagents', 'send_message'],
  });
  assert.equal(body.trim().length, 642);
  assert.equal(sha256(body.trim()), hash);
  assert.equal(body.trim(), read(path.join(plugin, 'skills/setup/assets/antigravity.md')).trim());
  assert.deepEqual(f.read(), f.original);
  assert.equal(f.verify().status, 'applied-pending-session');
  assert.equal(f.verify().paseo.registration, 'absent');
});

test('Paseo registration is additive, preserves the default and existing provider, and restores references before the agent', t => {
  const f = fixture(t, true);
  const existing = read(f.config);
  assert.equal(f.config, path.join(f.env.PASEO_CONFIG_DIR, 'config.json'));
  const raw = { ...f.options, env: f.env };
  assert.deepEqual(targetsFor(host, raw), targetsFor(host, f.options));
  assert.ok(createPlan({ host, select: [agent, paseo] }, raw).planDigest);
  const custom = path.join(f.home, 'agy-custom');
  const env = { ...f.env, ANTIGRAVITY_CONFIG_DIR: custom };
  assert.equal(targetsFor(host, { env }).definition[0].file, path.join(custom, 'agents/emeth.md'));
  f.apply([agent]);
  assert.equal(read(f.config), existing);
  assert.equal(f.apply([paseo]).status, 'applied-pending-session');
  assert.equal(f.apply([paseo]).status, 'unchanged');
  const config = f.read();
  assert.deepEqual(config.agents.providers['emeth-agy'], provider);
  delete config.agents.providers['emeth-agy'];
  assert.deepEqual(config, f.original);
  assert.equal(fs.existsSync(path.join(f.env.PASEO_DIR, 'config.json')), false);
  assert.equal(restoreSelections({ host, select: [agent] }, f.options).reason, 'missing-dependency');
  assert.equal(restoreSelections({ host, select: [paseo] }, f.options).status, 'applied-pending-session');
  assert.equal(read(f.config), existing);
  assert.equal(fs.existsSync(f.definition), true);
  assert.equal(f.verify({ runtime: { antigravity: { paseo: { restored: true } } } }).paseo.restoration, 'verified');
  f.apply([paseo]);
  assert.equal(restoreSelections({ host }, f.options).status, 'applied-pending-session');
  assert.equal(fs.existsSync(f.definition), false);
  assert.equal(read(f.config), existing);
});

test('P8 only an exact Paseo --agent selection retains the Emeth file on restore', t => {
  const f = fixture(t);
  f.original.agents.providers.other = { command: ['agy', 'acp', '--agent', 'emeth-helper'] };
  f.original.agents.providers.similar = { command: ['agy', 'acp', '--agent=emeth-other', '--label', 'emeth'] };
  write(f.config, f.original);
  f.apply([agent, paseo]);
  assert.deepEqual(restoreSelections({ host }, f.options).retained, []);
  assert.equal(fs.existsSync(f.definition), false);
  assert.deepEqual(f.read(), f.original);
  assert.equal(f.apply([agent]).status, 'applied-pending-session');
  f.original.agents.providers.other = { command: ['agy', 'acp', '--agent', 'emeth'] };
  write(f.config, f.original);
  assert.deepEqual(restoreSelections({ host }, f.options).retained, [f.definition]);
  assert.equal(fs.existsSync(f.definition), true);
  assert.deepEqual(f.read(), f.original);
});

for (const source of ['recorded', 'default', 'unreadable', 'unresolvable']) {
  test('R5 agent-only restore after PASEO_DIR changes checks the ' + source + ' Paseo root', t => {
    const f = fixture(t);
    const dirA = path.join(f.home, 'paseo-a');
    const dirB = path.join(f.home, 'paseo-b');
    fs.mkdirSync(dirA);
    fs.mkdirSync(dirB);
    const configA = path.join(dirA, 'config.json');
    const configB = path.join(dirB, 'config.json');
    const original = f.read();
    original.agents.providers.custom.command = ['agy', 'acp', '--agent', 'emeth'];
    write(source === 'default' ? f.config : configA, original);
    write(configB, f.original);
    f.options.env.PASEO_DIR = dirA;
    assert.equal(f.apply([agent]).status, 'applied-pending-session');
    const installed = read(f.definition);
    const state = read(f.paths.state);
    f.options.env.PASEO_DIR = dirB;
    if (source === 'unreadable') fs.writeFileSync(configA, '{');
    if (source === 'unresolvable') {
      fs.unlinkSync(configA);
      fs.rmdirSync(dirA);
    }
    const restored = restoreSelections({ host }, f.options);
    assert.equal(restored.status, 'applied-pending-session');
    assert.deepEqual(restored.retained, [f.definition]);
    assert.equal(read(f.definition), installed);
    assert.deepEqual(JSON.parse(read(configB)), f.original);
    assert.doesNotMatch(state + JSON.stringify(restored), /DO_NOT_ECHO/);
    if (source === 'unreadable' || source === 'unresolvable') assert.match(restored.notice, /Paseo/);
    else assert.deepEqual(JSON.parse(read(source === 'default' ? f.config : configA)), original);
  });
}

test('R5 a config override does not hide a current PASEO_DIR reference during agent-only restore', t => {
  const f = fixture(t, true);
  assert.equal(f.apply([agent]).status, 'applied-pending-session');
  const current = path.join(f.home, 'paseo-other');
  fs.mkdirSync(current);
  const config = path.join(current, 'config.json');
  const referenced = { agents: { providers: { custom: { command: ['agy', 'acp', '--agent=emeth'] } } } };
  write(config, referenced);
  const options = normalizeHostOptions(host, { ...f.options, env: { ...f.env, PASEO_DIR: current } });
  assert.deepEqual(restoreSelections({ host }, options).retained, [f.definition]);
  assert.equal(fs.existsSync(f.definition), true);
  assert.deepEqual(JSON.parse(read(config)), referenced);
  assert.deepEqual(f.read(), f.original);
});

test('R5 an interrupted acquisition retains the agent and explains an unreadable journaled Paseo root', t => {
  const f = installedSetup(t, host);
  const definition = f.targets(host).definition[0].file;
  const known = path.join(f.home, 'paseo-original');
  fs.mkdirSync(known);
  const config = path.join(known, 'config.json');
  write(config, { agents: { providers: { custom: { command: ['agy', 'acp', '--agent', 'emeth'] } } } });
  f.env.PASEO_DIR = known;
  f.interruptApply(definition, '--host', host, '--select', agent);
  const installed = read(definition);
  assert.equal(fs.existsSync(f.paths.state), false);
  fs.writeFileSync(config, '{');
  f.env.PASEO_DIR = path.join(f.home, 'paseo-other');
  const blocked = f.cli('restore', '--host', host);
  assert.equal(blocked.status, 'recovery-needed');
  assert.match(blocked.notice, /Paseo/);
  const released = f.cli('restore', '--host', host, '--release');
  assert.equal(released.status, 'applied-pending-session');
  assert.match(released.notice, /Paseo/);
  assert.equal(read(definition), installed);
  assert.equal(read(config), '{');
});

test('R5 approval binds the observed Paseo root and later acquisitions retain earlier roots', t => {
  const f = fixture(t);
  const choice = { host, select: [agent] };
  const known = path.join(f.home, 'first-paseo');
  fs.mkdirSync(known);
  write(path.join(known, 'config.json'), { agents: { providers: { custom: { command: ['agy', 'acp', '--agent=emeth'] } } } });
  f.options.env.PASEO_DIR = known;
  const approved = createPlan(choice, f.options);
  f.options.env.PASEO_DIR = path.join(f.home, 'new-paseo');
  assert.equal(applyPlan({ ...choice, expect: approved.planDigest }, f.options).reason, 'replan');
  assert.equal(fs.existsSync(f.definition), false);
  f.options.env.PASEO_DIR = known;
  f.apply([agent]);
  f.options.env.PASEO_DIR = path.join(f.home, 'new-paseo');
  f.apply([paseo]);
  assert.equal(f.apply([agent, paseo]).status, 'unchanged');
  assert.deepEqual(restoreSelections({ host }, f.options).retained, [f.definition]);
});

test('Paseo cannot attach a modified dependency; an invalid optional config does not block agent-only inspection', t => {
  const f = fixture(t);
  fs.writeFileSync(f.config, '{');
  const facts = f.inspect();
  assert.equal(facts.items[0].supported, true);
  assert.equal(facts.items[1].supported, false);
  assert.equal(f.apply([agent]).status, 'applied-pending-session');
  assert.equal(read(f.config), '{');
  write(f.config, f.original);
  fs.writeFileSync(f.definition, 'edited');
  assert.equal(createPlan({ host, select: [paseo] }, f.options).status, 'unsupported');
  assert.deepEqual(f.read(), f.original);
  assert.equal(f.verify().status, 'conflict');
});

test('never take a user-owned provider or agent, even with replacement approval', t => {
  const f = fixture(t);
  const config = f.read();
  config.agents.providers['emeth-agy'] = { token: 'DO_NOT_ECHO' };
  write(f.config, config);
  const request = { host, select: [agent, paseo], replace: [paseo] };
  const result = createPlan(request, f.options);
  assert.equal(result.reason, 'user-owned');
  assert.equal(f.inspect().items[1].current, 'user-owned');
  assert.doesNotMatch(JSON.stringify([result, f.inspect()]), /DO_NOT_ECHO/);
  assert.equal(fs.existsSync(f.definition), false);
  assert.deepEqual(f.read(), config);
  fs.mkdirSync(path.dirname(f.definition));
  fs.writeFileSync(f.definition, 'user agent');
  assert.equal(createPlan({ host, select: [agent], replace: [agent] }, f.options).reason, 'user-owned');
  assert.equal(read(f.definition), 'user agent');
});

test('Paseo checks launch PATH and agent discovery separately from restart, session, palette and attachment metadata', t => {
  const f = fixture(t);
  f.apply([agent, paseo]);
  assert.equal(f.config, path.join(f.home, '.paseo/config.json'));
  const pending = f.verify();
  assert.equal(pending.paseo.registration, 'verified');
  assert.equal(pending.paseo.executable, 'unconfirmed');
  assert.equal(pending.paseo.restart, 'unconfirmed');
  assert.equal(pending.status, 'applied-pending-session');
  let calls = 0;
  const paseoProbe = ({ env, agentFile, command }) => {
    calls++;
    assert.equal(env.PATH, f.home);
    assert.equal(agentFile, f.definition);
    assert.deepEqual(command, provider.command);
    return { agentDiscovered: true };
  };
  const unavailable = f.verify({ paseoProbe: () => { throw Error('PRIVATE'); }, paseoEnv: f.env });
  assert.equal(unavailable.paseo.registration, 'verified');
  assert.equal(unavailable.paseo.globalAgent, 'failed');
  assert.doesNotMatch(JSON.stringify(unavailable), /PRIVATE/);
  const missing = f.verify({ paseoProbe, paseoEnv: { ...f.env, PATH: f.root } });
  assert.equal(missing.paseo.executable, 'failed');
  const wrongHome = f.verify({ paseoProbe, paseoEnv: { ...f.env, GEMINI_CONFIG_DIR: f.root } });
  assert.equal(wrongHome.paseo.globalAgent, 'failed');
  assert.equal(calls, 0);
  const runtime = { antigravity: { session: 'new', agent: 'emeth', bodyHash: hash, paseo: {
    restart: true, defaultProvider: { newConversation: true, resume: true },
    experimentalProvider: { newConversation: true, resume: false, response: 'SKILL_OK', palette: true },
  } } };
  const options = { paseoEnv: f.env, paseoProbe, runtime };
  const checked = f.verify(options);
  assert.equal(calls, 1);
  assert.equal(checked.paseo.executable, 'verified');
  assert.equal(checked.paseo.globalAgent, 'verified');
  assert.equal(checked.paseo.defaultProvider.resume, 'verified');
  assert.equal(checked.paseo.experimentalProvider.resume, 'failed');
  assert.equal(checked.paseo.experimentalProvider.cancellation, 'unconfirmed');
  assert.equal(checked.paseo.experimentalProvider.permissions, 'unconfirmed');
  assert.equal(checked.paseo.experimentalProvider.palette, 'verified');
  assert.equal(checked.paseo.experimentalProvider.skillAttachment, 'unconfirmed');
  assert.equal(checked.status, 'applied-pending-session');
  Object.assign(runtime.antigravity.paseo.experimentalProvider, {
    resume: true, permissions: true, cancellation: true, skillMetadata: { type: 'SKILL', path: 'example/SKILL.md' },
  });
  assert.equal(f.verify(options).paseo.experimentalProvider.skillAttachment, 'verified');
  assert.equal(f.verify(options).status, 'applied-pending-session');
  Object.assign(runtime.antigravity.paseo.defaultProvider, {
    permissions: true, cancellation: true, palette: true, skillMetadata: { type: 'SKILL', path: 'example/SKILL.md' },
  });
  assert.equal(f.verify(options).status, 'verified');
});

// Real CLI discovery, without starting an ACP or model session. The plugin's
// file inventory includes Claude profiles even when none are selectable.
if (process.env.EMETH_STAGE4_AGY_BINARY) test('native Antigravity: Claude agents never shadow the selected global agent', t => {
  const { execFileSync } = require('node:child_process');
  const binary = process.env.EMETH_STAGE4_AGY_BINARY;
  assert.ok(path.isAbsolute(binary));
  const f = stage4Fixture(t);
  const env = { ...f.env, TMP: f.home, TEMP: f.home, TMPDIR: f.home, ANTIGRAVITY_APP_DATA_DIR: f.antigravityAppDataDir,
    ANTIGRAVITY_CONFIG_DIR: f.env.GEMINI_CONFIG_DIR, PLUGIN_DATA: path.join(f.home, 'plugin-data'),
    XDG_CACHE_HOME: path.join(f.home, 'cache'), XDG_DATA_HOME: path.join(f.home, 'data'),
    PATH: [path.dirname(binary), f.env.PATH || f.env.Path].join(path.delimiter) };
  const cli = (...args) => execFileSync(binary, args, { env, cwd: f.home, timeout: 20000, windowsHide: true, encoding: 'utf8' });
  const inventory = () => JSON.parse(cli('plugin', 'list', '--json'));
  const agents = () => cli('agent').split(/\r?\n/).filter(line => /^emeth(?:$|-)/.test(line));
  env.ANTIGRAVITY_VERSION = cli('--version').trim();
  assert.deepEqual(inventory(), []);
  fs.cpSync(plugin, path.join(env.GEMINI_CONFIG_DIR, 'plugins/emeth-discipline'), { recursive: true });
  assert.equal(inventory()[0].enabled, true);
  assert.deepEqual(agents(), []);
  const options = normalizeHostOptions(host, { env });
  options.adapter = createHostPlanAdapter(host, options);
  const request = { host, select: [agent, paseo] };
  const plan = createPlan(request, options);
  assert.equal(applyPlan({ ...request, expect: plan.planDigest }, options).status, 'applied-pending-session');
  assert.deepEqual(agents(), ['emeth']);
  const actual = getHostAdapter(host).verify({ ...options, paseoEnv: env,
    paseoProbe: () => ({ agentDiscovered: agents().includes('emeth') }) });
  assert.equal(actual.paseo.globalAgent, 'verified');
  assert.equal(actual.status, 'applied-pending-session');
  assert.equal(restoreSelections({ host }, options).status, 'applied-pending-session');
  assert.deepEqual(agents(), []);
  cli('plugin', 'disable', 'emeth-discipline');
  assert.equal(inventory()[0].enabled, false);
  assert.equal(inspectHost(host, options).supported, false);
});
