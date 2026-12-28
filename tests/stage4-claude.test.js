'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { parse } = require('yaml');
const { stage4Fixture, installedSetup } = require('./helpers/stage4-fixture');
const { sha256, hostKey, hostRoot } = require('../plugins/emeth-discipline/lib/setup/contracts');
const { createPlan } = require('../plugins/emeth-discipline/lib/setup/plan');
const { readState, applyPlan, restoreSelections } = require('../plugins/emeth-discipline/lib/setup/state');
const { getHostAdapter, inspectHost, createHostPlanAdapter } = require('../plugins/emeth-discipline/lib/setup/hosts');

const plugin = path.resolve(__dirname, '../plugins/emeth-discipline');
const host = 'claude';
const agent = 'claude.agent';
const exclude = 'claude.no-glob-grep';
const base = 'emeth-discipline:emeth';
const hash = sha256(fs.readFileSync(path.join(plugin, 'agents/emeth.md'), 'utf8').split(/^---\s*$/m)[2].trim());
const pluginId = 'emeth-discipline@emeth-discipline';
const write = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2));

function fixture(t, settings = {}) {
  const f = stage4Fixture(t);
  f.env.PATH = f.home;
  f.env.CLAUDE_CONFIG_DIR = path.join(f.home, 'custom-claude');
  const install = command => fs.writeFileSync(path.join(f.home, command + (process.platform === 'win32' ? '.exe' : '')), '', { mode: 0o755 });
  install('claude');
  const root = f.env.CLAUDE_CONFIG_DIR;
  const dir = path.join(root, 'plugins/cache/emeth-discipline/emeth-discipline/fixture');
  fs.cpSync(plugin, dir, { recursive: true });
  const registry = path.join(root, 'plugins/installed_plugins.json');
  write(registry, { version: 2, plugins: { [pluginId]: [{ scope: 'user', installPath: dir }] } });
  const file = path.join(root, 'settings.json');
  write(file, { enabledPlugins: { [pluginId]: true }, ...settings });
  const options = { ...f.options, adapter: createHostPlanAdapter(host, f.options) };
  function apply(select, replace = []) {
    const request = { host, select, replace };
    const approved = createPlan(request, options);
    assert.ok(approved.planDigest, JSON.stringify(approved));
    return applyPlan({ ...request, expect: approved.planDigest }, options);
  }
  return { ...f, dir, registry, options, root, install, apply, file,
    restore: select => restoreSelections({ host, select }, options),
    read: () => JSON.parse(fs.readFileSync(file)),
    inspect: evidence => inspectHost(host, { ...options, evidence: { claude: evidence } }),
    verify: runtime => getHostAdapter(host).verify({ ...options, runtime: { claude: runtime } }),
    entry: () => readState(options).hosts[hostKey(host, hostRoot(host, options))] };
}

test('B3 a Claude session root cannot replace user settings or a user-scoped installation', t => {
  const f = fixture(t);
  f.env.CLAUDE_PLUGIN_ROOT = plugin;
  const check = () => {
    const facts = f.inspect();
    const plan = createPlan({ host, select: [agent] }, f.options);
    assert.equal(facts.detected, true);
    assert.deepEqual([facts.supported, plan.status, Boolean(plan.planDigest)], [false, 'unsupported', false]);
  };
  const settings = f.read();
  fs.unlinkSync(f.file);
  check();
  write(f.file, settings);
  write(f.registry, { plugins: { [pluginId]: [{ scope: 'project', installPath: f.dir }] } });
  check();
  fs.unlinkSync(f.registry);
  fs.unlinkSync(f.file);
  f.env.CLAUDE_CONFIG_DIR = path.join(f.home, 'not-installed');
  check();
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});

test('all search profile transitions share one key and one original; removing exclusions falls back before full restore', t => {
  const f = fixture(t, { agent: 'personal', model: 'unchanged', env: { TOKEN: 'NEVER_ECHO' } });
  const before = f.read();
  assert.equal(f.inspect().conflict, true);
  assert.doesNotMatch(JSON.stringify(f.inspect()), /NEVER_ECHO/);
  assert.equal(createPlan({ host, select: [exclude] }, f.options).reason, 'missing-dependency');
  assert.equal(createPlan({ host, select: [agent] }, f.options).reason, 'replacement-required');
  f.apply([agent], [agent]);
  assert.equal(f.read().agent, base);
  f.apply([exclude]);
  assert.equal(f.read().agent, base + '-no-glob-grep');
  const targets = Object.values(f.entry().targets);
  assert.equal(targets.length, 1);
  assert.equal(targets[0].originalValue, 'personal');
  assert.deepEqual(targets[0].ids, [agent, exclude]);
  assert.equal(f.restore([agent]).reason, 'missing-dependency');
  f.restore([exclude]);
  assert.equal(f.read().agent, base);
  f.restore([agent]);
  assert.deepEqual(f.read(), before);
  assert.equal(f.entry(), undefined);
  assert.equal(fs.existsSync(path.join(f.root, 'agents')), false);
});

test('R4 a pending Claude profile change retains the first user value and keys still being restored', t => {
  const f = installedSetup(t, host);
  const simplify = 'claude.skill.simplify';
  const settings = () => JSON.parse(fs.readFileSync(f.settings, 'utf8'));
  write(f.settings, { ...settings(), agent: 'personal', skillOverrides: { simplify: 'on' } });
  const installed = f.apply(host, '--select', agent, simplify, '--replace');
  const guide = () => fs.readFileSync(installed.recoveryGuide, 'utf8');
  const before = guide();
  f.interruptApply(f.settings, '--host', host, '--select', exclude, '--deselect', simplify);
  assert.equal(settings().agent, base + '-no-glob-grep');
  assert.equal(settings().skillOverrides.simplify, 'user-invocable-only');
  assert.match(guide(), /agent: Restore the previous value "personal".*emeth-discipline:emeth-no-glob-grep/);
  assert.match(guide(), /skillOverrides\.simplify: Restore the previous value "on"/);
  assert.equal(f.cli('restore', '--host', host).status, 'rolled-back');
  assert.equal(settings().agent, base);
  assert.equal(guide(), before);
  assert.equal(f.apply(host, '--select', exclude, '--deselect', simplify).status, 'applied-pending-session');
  assert.doesNotMatch(guide(), /skillOverrides\.simplify/);
  assert.match(guide(), /agent: Restore the previous value "personal".*emeth-discipline:emeth-no-glob-grep/);
});

test('R4 the journal covers newly owned keys whose existing value already matches', t => {
  const f = installedSetup(t, host);
  const settings = () => JSON.parse(fs.readFileSync(f.settings, 'utf8'));
  write(f.settings, { ...settings(), agent: base, skillOverrides: { simplify: 'on' } });
  const first = f.apply(host, '--select', 'claude.skill.dataviz');
  f.interruptApply(f.settings, '--host', host, '--select', agent, 'claude.skill.simplify', '--replace');
  const original = /agent: Restore the previous value "emeth-discipline:emeth"/;
  assert.match(fs.readFileSync(first.recoveryGuide, 'utf8'), original);
  fs.writeFileSync(first.recoveryGuide, 'my notes');
  write(f.settings, { ...settings(), skillOverrides: { ...settings().skillOverrides, simplify: 'off' } });
  const blocked = f.cli('restore', '--host', host);
  assert.equal(blocked.status, 'recovery-needed');
  assert.match(fs.readFileSync(blocked.recoveryGuide, 'utf8'), original);
  assert.equal(fs.readFileSync(first.recoveryGuide, 'utf8'), 'my notes');
});

test('only explicit per-skill overrides are applied; distinguish manual invocation and dataviz specialization', t => {
  const f = fixture(t, { skillOverrides: { unrelated: 'on', dataviz: 'user-invocable-only' } });
  const original = f.read();
  const simplify = 'claude.skill.simplify', dataviz = 'claude.skill.dataviz';
  const facts = f.inspect();
  assert.match(facts.items.find(item => item.id === simplify).reason, /user-invocable-only/);
  assert.match(facts.items.find(item => item.id === dataviz).reason, /specialization/);
  f.apply([agent]);
  assert.deepEqual(f.read().skillOverrides, original.skillOverrides);
  f.apply([simplify]);
  assert.deepEqual(f.read().skillOverrides, { ...original.skillOverrides, simplify: 'user-invocable-only' });
  assert.equal(f.verify({ session: 'new', account: true, agent: base, bodyHash: hash,
    skillOverrides: { simplify: 'user-invocable-only' } }).status, 'verified');
  assert.equal(createPlan({ host, select: [dataviz] }, f.options).reason, 'replacement-required');
  f.apply([dataviz], [dataviz]);
  assert.deepEqual(f.read().skillOverrides, { simplify: 'user-invocable-only', dataviz: 'name-only', unrelated: 'on' });
  assert.equal(createPlan({ host, select: ['claude.skill.unrelated'] }, f.options).status, 'unsupported');
  f.restore([simplify]);
  assert.deepEqual(f.read().skillOverrides, { dataviz: 'name-only', unrelated: 'on' });
  f.restore();
  assert.deepEqual(f.read(), original);
});

test('a same-named user skill or command never becomes a built-in optimization', t => {
  const f = fixture(t);
  for (const [skill, relative] of [['simplify', 'skills/simplify/SKILL.md'], ['dataviz', 'commands/dataviz.md']]) {
    const file = path.join(f.root, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, 'private instructions');
    const id = 'claude.skill.' + skill;
    const fact = f.inspect().items.find(item => item.id === id);
    assert.equal(fact.supported, false);
    assert.match(fact.reason, /user/i);
    assert.equal(createPlan({ host, select: [id], replace: [id] }, f.options).status, 'unsupported');
    assert.equal(fs.readFileSync(file, 'utf8'), 'private instructions');
  }
  assert.equal(f.read().skillOverrides, undefined);
});

// Optional account-free native packaging check using only a local marketplace.
if (process.env.EMETH_STAGE4_CLAUDE_BINARY) test('native Claude Code: validate and register both profiles', t => {
  const { execFileSync } = require('node:child_process');
  const binary = process.env.EMETH_STAGE4_CLAUDE_BINARY;
  assert.ok(path.isAbsolute(binary));
  const f = stage4Fixture(t);
  const env = { ...f.env, TMP: f.home, TEMP: f.home, TMPDIR: f.home,
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', DISABLE_AUTOUPDATER: '1', DISABLE_TELEMETRY: '1' };
  const cli = (...args) => execFileSync(binary, args, { env, cwd: f.home, encoding: 'utf8', timeout: 30000, windowsHide: true });
  const output = cli('plugin', 'validate', plugin);
  for (const suffix of ['', '-no-glob-grep']) {
    assert.ok(output.split(/\r?\n/).some(line => line.trim().endsWith('agents: ' + base + suffix)));
  }
  const market = path.join(f.home, 'market');
  for (const file of ['.claude-plugin/marketplace.json', 'plugins/emeth-discipline']) {
    fs.cpSync(path.resolve(__dirname, '..', file), path.join(market, file), { recursive: true });
  }
  cli('plugin', 'marketplace', 'add', market);
  cli('plugin', 'install', pluginId, '--scope', 'user');
  const facts = inspectHost(host, { env, evidence: { claude: { executable: true } } });
  assert.equal(facts.supported, true);
  assert.ok(facts.staticProfiles.every(profile => profile.valid));
});
