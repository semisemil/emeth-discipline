'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { parse } = require('yaml');
const { stage4Fixture, installedSetup } = require('./helpers/stage4-fixture');
const { targetsFor } = require('../plugins/emeth-discipline/lib/setup/contracts');
const { createPlan } = require('../plugins/emeth-discipline/lib/setup/plan');
const { applyPlan, restoreSelections } = require('../plugins/emeth-discipline/lib/setup/state');
const { getHostAdapter, normalizeHostOptions, inspectHost, createHostPlanAdapter } = require('../plugins/emeth-discipline/lib/setup/hosts');

const host = 'antigravity';
const agent = 'antigravity.agent';
const paseo = 'antigravity.paseo';
const plugin = path.resolve(__dirname, '../plugins/emeth-discipline');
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

for (const source of ['recorded', 'unreadable']) {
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
    write(configA, original);
    write(configB, f.original);
    f.options.env.PASEO_DIR = dirA;
    assert.equal(f.apply([agent]).status, 'applied-pending-session');
    const installed = read(f.definition);
    const state = read(f.paths.state);
    f.options.env.PASEO_DIR = dirB;
    if (source === 'unreadable') fs.writeFileSync(configA, '{');
    const restored = restoreSelections({ host }, f.options);
    assert.equal(restored.status, 'applied-pending-session');
    assert.deepEqual(restored.retained, [f.definition]);
    assert.equal(read(f.definition), installed);
    assert.deepEqual(JSON.parse(read(configB)), f.original);
    assert.doesNotMatch(state + JSON.stringify(restored), /DO_NOT_ECHO/);
    if (source === 'unreadable') assert.match(restored.notice, /Paseo/);
    else assert.deepEqual(JSON.parse(read(configA)), original);
  });
}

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
