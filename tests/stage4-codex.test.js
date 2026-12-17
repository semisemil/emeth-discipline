'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { stage4Fixture } = require('./helpers/stage4-fixture');
const { sha256, pluginVersion } = require('../plugins/emeth-discipline/lib/setup/contracts');
const { readKey, readText } = require('../plugins/emeth-discipline/lib/setup/patch');
const { createPlan } = require('../plugins/emeth-discipline/lib/setup/plan');
const { applyPlan, restoreSelections } = require('../plugins/emeth-discipline/lib/setup/state');
const {
  getHostAdapter, listHostAdapters, discoverAllHosts, inspectHost, createHostPlanAdapter,
} = require('../plugins/emeth-discipline/lib/setup/hosts');

const host = 'codex';
const request = { host, select: ['codex.prompt'] };
const hash = '6ecfd03ea1a54f260255f928f2c0038206dbdfc815da297f230a6eb56e08dda6';
const plugin = path.resolve(__dirname, '../plugins/emeth-discipline');
const registration = '[plugins."emeth-discipline@emeth-discipline"]\r\nenabled = true\r\n';

function fixture(t, original = '') {
  const f = stage4Fixture(t);
  f.env.PATH = f.home;
  f.env.CODEX_VERSION = '0.177.4';
  const executable = path.join(f.home, process.platform === 'win32' ? 'codex.exe' : 'codex');
  fs.writeFileSync(executable, '', { mode: 0o755 });
  const dir = path.join(f.env.CODEX_HOME, 'plugins/cache/emeth-discipline/emeth-discipline', pluginVersion);
  fs.cpSync(plugin, dir, { recursive: true });
  const [managed, config] = f.targets(host).prompt;
  fs.writeFileSync(config.file, original + registration);
  const options = { ...f.options, adapter: createHostPlanAdapter(host, f.options) };
  function apply(choice = request) {
    const plan = createPlan(choice, options);
    assert.ok(plan.planDigest, JSON.stringify(plan));
    return applyPlan({ ...choice, expect: plan.planDigest }, options);
  }
  return { ...f, options, apply, dir, executable, config: config.file, managed: managed.file,
    key: () => readKey(readText(config.file), config.kind, config.key).value,
    verify: runtime => getHostAdapter(host).verify({ ...options, runtime: { codex: runtime } }) };
}

test('B3 a Codex session root cannot replace the user registration or the installed cache', t => {
  const f = fixture(t);
  f.env.PLUGIN_ROOT = plugin;
  const check = () => {
    const facts = inspectHost(host, f.options);
    const plan = createPlan(request, f.options);
    assert.equal(facts.detected, true);
    assert.deepEqual([facts.supported, plan.status, Boolean(plan.planDigest)], [false, 'unsupported', false]);
  };
  fs.unlinkSync(f.config);
  check();
  fs.writeFileSync(f.config, registration);
  fs.unlinkSync(path.join(f.dir, '.codex-plugin/plugin.json'));
  check();
  fs.unlinkSync(f.config);
  f.env.CODEX_HOME = path.join(f.home, 'not-installed');
  check();
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});

test('B3 a Windows startup override cannot point away from the Rules entrypoint', t => {
  const f = fixture(t);
  const file = path.join(f.dir, 'hooks/codex-hooks.json');
  const hooks = JSON.parse(readText(file));
  hooks.hooks.SessionStart[0].hooks[0].commandWindows = 'node missing.js';
  fs.writeFileSync(file, JSON.stringify(hooks));
  const options = { ...f.options, platform: 'win32' };
  options.adapter = createHostPlanAdapter(host, options);
  assert.equal(inspectHost(host, options).supported, false);
  assert.equal(createPlan(request, options).status, 'unsupported');
});

for (const [kind, bad] of [
  ['bare carriage return', '# comment\rmodel="fixture"'],
  ['oversized integer', 'limits=[9223372036854775808]'],
  ['quoted hook switch', 'features.hooks = "false"'],
  ['numeric hook switch', 'features = { codex_hooks = 1 }'],
  ['table-valued hook switch', '[features.hooks]'],
  ['non-table hooks', 'hooks = false'],
  ['non-table state', 'hooks.state = []'],
  ['mistyped startup override', 'hooks.state."emeth-discipline@emeth-discipline:hooks/codex-hooks.json:session_start:0:0".enabled = "true"'],
  ['profile instruction path type', 'profiles.work.model_instructions_file = false'],
]) test('R3 Codex refuses ' + kind + ' before planning or writing', t => {
  const f = fixture(t, bad + '\n');
  const before = readText(f.config);
  const inspected = inspectHost(host, f.options);
  const plan = createPlan(request, f.options);
  assert.equal(inspected.supported, false);
  assert.ok(['unsupported', 'conflict'].includes(plan.status), JSON.stringify(plan));
  assert.equal(plan.planDigest, undefined);
  assert.equal(readText(f.config), before);
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});

test('R3 a mistyped hook switch introduced after apply prevents restore from rewriting invalid TOML', t => {
  const f = fixture(t);
  assert.equal(f.apply().status, 'applied-pending-session');
  const invalid = 'features.hooks = "yes"\n' + readText(f.config);
  fs.writeFileSync(f.config, invalid);
  const state = readText(f.paths.state);
  const result = restoreSelections({ host }, f.options);
  assert.equal(result.status, 'conflict');
  assert.equal(readText(f.config), invalid);
  assert.equal(readText(f.paths.state), state);
  assert.equal(sha256(readText(f.managed).trim()), hash);
});

test('B4 restoring Documents/codex.md removes the unreferenced managed namesake and allows reapplication', t => {
  const f = fixture(t);
  const original = path.join(f.home, 'Documents', 'codex.md');
  fs.mkdirSync(path.dirname(original));
  fs.writeFileSync(original, 'personal instructions');
  const config = 'model_instructions_file = ' + JSON.stringify(original) + ' # keep\n' +
    'developer_instructions = ' + JSON.stringify(f.managed) + '\n' +
    '[profiles.other]\nmodel_instructions_file = "other/codex.md" # codex.md\n' + registration;
  fs.writeFileSync(f.config, config);
  const choice = { ...request, replace: request.select };
  assert.equal(f.apply(choice).status, 'applied-pending-session');
  assert.equal(f.key(), f.managed);
  const restored = restoreSelections({ host }, f.options);
  assert.equal(restored.status, 'applied-pending-session');
  assert.equal(readText(f.config), config);
  assert.equal(readText(original), 'personal instructions');
  assert.deepEqual([fs.existsSync(f.managed), createPlan(choice, f.options).reason], [false, undefined]);
  assert.equal(f.apply(choice).status, 'applied-pending-session');
  assert.equal(f.key(), f.managed);
});

test('B4 an inline profile reference through a relative directory alias keeps the managed file', t => {
  const f = fixture(t);
  f.apply();
  const alias = path.join(f.env.CODEX_HOME, 'alias');
  fs.symlinkSync(f.paths.managed, alias, process.platform === 'win32' ? 'junction' : 'dir');
  fs.writeFileSync(f.config, 'profiles = { "my.profile" = { model_instructions_file = "alias/codex.md" } }\n' + readText(f.config));
  const restored = restoreSelections({ host }, f.options);
  assert.equal(restored.status, 'applied-pending-session');
  assert.deepEqual(restored.retained, [f.managed]);
  assert.equal(f.key(), undefined);
  assert.equal(sha256(readText(f.managed).trim()), hash);
});

test('registry discovers exactly three hosts; Codex requires an enabled Emeth installation and startup hook', t => {
  const f = fixture(t);
  assert.deepEqual(listHostAdapters().map(a => a.host), ['codex', 'claude', 'antigravity']);
  assert.throws(() => getHostAdapter('paseo'));
  const [codex, claude, agy] = discoverAllHosts(f.options);
  assert.equal(codex.root, f.env.CODEX_HOME);
  assert.equal(codex.hostVersion, '0.177.4');
  assert.equal(codex.supported, true);
  assert.equal(codex.hooksTrusted, 'unconfirmed');
  assert.equal(claude.supported, false);
  assert.equal(agy.supported, false);
  fs.writeFileSync(f.config, registration.replace('true', 'false'));
  assert.equal(createPlan(request, f.options).status, 'unsupported');
  fs.writeFileSync(f.config, registration);
  fs.unlinkSync(path.join(f.dir, 'hooks/run.js'));
  const observed = inspectHost(host, f.options);
  assert.equal(observed.installed, true);
  assert.equal(observed.items[0].supported, false);
  assert.equal(createPlan(request, f.options).status, 'unsupported');
  fs.unlinkSync(path.join(f.dir, '.codex-plugin/plugin.json'));
  assert.equal(getHostAdapter(host).discover(f.options).installed, false);
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});

test('inspection reports only safe facts; installed built-ins are not evidence of exposure', t => {
  const f = fixture(t, 'model_instructions_file = "sk-secret123456"\r\napi_key = "KEEP_PRIVATE"\r\n');
  const skill = path.join(f.env.CODEX_HOME, 'skills/.system/example');
  fs.mkdirSync(skill, { recursive: true });
  fs.writeFileSync(path.join(skill, 'SKILL.md'), 'KEEP_PRIVATE');
  const before = readText(f.config);
  const facts = inspectHost(host, f.options);
  assert.equal(facts.conflict, true);
  assert.match(facts.items[0].reason, /Conflict/);
  assert.equal(facts.items[0].evidence, 'listed');
  assert.equal(facts.builtins.installed, 1);
  assert.equal(facts.builtins.exposed, null);
  assert.deepEqual(facts.builtins.defaultDisable, []);
  const measured = inspectHost(host, { ...f.options, evidence: { codex: { baseInstructionsHash: hash, exposedBuiltins: 0 } } });
  assert.equal(measured.items[0].evidence, 'measured');
  assert.equal(measured.builtins.exposed, 0);
  assert.doesNotMatch(JSON.stringify([facts, measured]), /KEEP_PRIVATE|sk-secret/);
  assert.equal(readText(f.config), before);
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});

test('approved common prompt installs outside the cache; preserves BOM, CRLF, unrelated values and tables; restores absent key', t => {
  const original = '\uFEFF# user\r\nmodel = "different"\r\ndeveloper_instructions = "stay"\r\n' +
    'model_reasoning_effort = "medium"\r\nsandbox_mode = "read-only"\r\n' +
    '[profiles.work]\r\nmodel_instructions_file = "profile.md"\r\n[projects."here"]\r\ntrust_level = "trusted"\r\n';
  const f = fixture(t, original);
  const before = readText(f.config);
  assert.equal(f.apply().status, 'applied-pending-session');
  assert.equal(f.key(), path.join(f.paths.managed, 'codex.md'));
  assert.doesNotMatch(f.key(), /plugins[\\/]cache/);
  assert.equal(readText(f.config), '\uFEFFmodel_instructions_file = ' + JSON.stringify(f.key()) + '\r\n' + before.slice(1));
  assert.equal(readText(f.managed).trim().length, 1770);
  assert.equal(sha256(readText(f.managed).trim()), hash);
  assert.equal(readText(f.managed), readText(path.join(plugin, 'skills/setup/assets/codex.md')));
  const state = readText(f.paths.state);
  assert.equal(f.apply().status, 'unchanged');
  assert.equal(readText(f.paths.state), state);
  assert.equal(restoreSelections({ host }, f.options).status, 'applied-pending-session');
  assert.equal(readText(f.config), before);
  assert.equal(readText(f.managed), null);
});

test('custom prompt replacement needs the explicit ID and restoration leaves the original file intact', t => {
  const f = fixture(t, 'model_instructions_file = "mine.md" # local\r\n');
  const custom = path.join(f.env.CODEX_HOME, 'mine.md');
  fs.writeFileSync(custom, 'private instructions');
  const before = readText(f.config);
  assert.equal(createPlan(request, f.options).reason, 'replacement-required');
  assert.equal(f.apply({ ...request, replace: request.select }).status, 'applied-pending-session');
  assert.equal(f.key(), f.managed);
  assert.equal(restoreSelections({ host }, f.options).status, 'applied-pending-session');
  assert.equal(readText(f.config), before);
  assert.equal(readText(custom), 'private instructions');
});

test('new-session effective hash is distinct from application, caller overrides and resume; preserve user drift', t => {
  const f = fixture(t);
  f.apply();
  const observed = { session: 'new', baseInstructionsHash: hash };
  assert.equal(f.verify().status, 'applied-pending-session');
  assert.equal(f.verify({ ...observed, session: 'resume' }).status, 'applied-pending-session');
  assert.equal(f.verify({ ...observed, baseInstructionsHash: sha256('caller') }).status, 'applied-pending-session');
  assert.equal(f.verify(observed).status, 'verified');
  fs.writeFileSync(f.managed, 'user');
  assert.equal(f.verify(observed).status, 'conflict');
  assert.equal(restoreSelections({ host }, f.options).status, 'conflict');
  assert.equal(readText(f.managed), 'user');
  assert.equal(f.key(), f.managed);
});

// Opt in with an absolute path to a native Codex CLI. Only the transport is
// stubbed: the CLI installs the local package, starts and resumes real threads,
// and constructs the actual request. No account or model endpoint is needed.
if (process.env.EMETH_STAGE4_CODEX_BINARY) test('native Codex: compare wire hashes on new, resumed and restored threads', async t => {
  const { execFile } = require('node:child_process');
  const { promisify } = require('node:util');
  const http = require('node:http');
  const binary = process.env.EMETH_STAGE4_CODEX_BINARY;
  assert.ok(path.isAbsolute(binary));
  const f = stage4Fixture(t);
  const tmp = path.join(f.root, 'tmp');
  const cwd = path.join(f.home, 'work');
  const market = path.join(f.home, 'market');
  fs.mkdirSync(tmp);
  fs.mkdirSync(cwd);
  const env = { ...f.env, TEMP: tmp, TMP: tmp, TMPDIR: tmp };
  const exec = promisify(execFile);
  async function cli(...args) {
    const result = exec(binary, args, { env, cwd, timeout: 30000, windowsHide: true });
    result.child.stdin.end();
    return (await result).stdout;
  }
  for (const file of ['.agents/plugins/marketplace.json', 'plugins/emeth-discipline']) {
    fs.cpSync(path.resolve(__dirname, '..', file), path.join(market, file), { recursive: true });
  }
  await cli('plugin', 'marketplace', 'add', market, '--json');
  await cli('plugin', 'add', 'emeth-discipline@emeth-discipline', '--json');
  const observed = [];
  const server = http.createServer(async (req, res) => {
    if (!req.url.endsWith('/responses')) return res.writeHead(404).end();
    let raw = '';
    req.setEncoding('utf8');
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw);
    const first = body.input.find(item => item.type === 'message' && item.role === 'developer');
    const text = (body.instructions || first?.content?.[0]?.text || '').trim();
    observed.push({ length: text.length, hash: sha256(text) });
    const response = { id: 'resp_' + observed.length, object: 'response', status: 'completed', model: body.model,
      output: [], usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } };
    const item = { id: 'msg_' + observed.length, type: 'message', role: 'assistant', status: 'completed',
      content: [{ type: 'output_text', text: 'ok', annotations: [] }] };
    const events = [
      { type: 'response.created', response: { ...response, status: 'in_progress' } },
      { type: 'response.output_item.done', output_index: 0, item },
      { type: 'response.completed', response: { ...response, output: [item] } },
    ];
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.end(events.map((event, i) => 'event: ' + event.type + '\ndata: ' +
      JSON.stringify({ ...event, sequence_number: i + 1 }) + '\n\n').join(''));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const config = path.join(env.CODEX_HOME, 'config.toml');
  const original = [
    'model_provider = "fixture"', 'model = "gpt-6.3-astra"', 'check_for_update_on_startup = false',
    'cli_auth_credentials_store = "file"', '[model_providers.fixture]', 'name = "Fixture"',
    'base_url = "http://127.0.0.1:' + server.address().port + '/v1"', 'wire_api = "responses"',
    'requires_openai_auth = false', 'request_max_retries = 0', 'stream_max_retries = 0', readText(config),
  ].join('\n');
  fs.writeFileSync(config, original);
  const options = { env, evidence: { codex: { executable: true } } };
  options.adapter = createHostPlanAdapter(host, options);
  async function session(id) {
    const count = observed.length;
    const output = await cli('exec', ...(id ? ['resume'] : []), '--json', '--skip-git-repo-check', ...(id ? [id] : []), 'Reply ok');
    assert.equal(observed.length, count + 1);
    return output.trim().split('\n').map(line => JSON.parse(line)).find(event => event.type === 'thread.started').thread_id;
  }
  await session();
  assert.ok(observed[0].length > 0);
  assert.notEqual(observed[0].hash, hash);
  const plan = createPlan(request, options);
  assert.equal(applyPlan({ ...request, expect: plan.planDigest }, options).status, 'applied-pending-session');
  const id = await session();
  assert.deepEqual(observed[1], { length: 1770, hash });
  const runtime = { codex: { session: 'new', baseInstructionsHash: observed[1].hash } };
  assert.equal(getHostAdapter(host).verify({ ...options, runtime }).status, 'verified');
  assert.equal(restoreSelections({ host }, options).status, 'applied-pending-session');
  assert.equal(await session(id), id);
  await session();
  assert.deepEqual(observed[2], observed[1]);
  assert.deepEqual(observed[3], observed[0]);
  t.diagnostic(JSON.stringify(observed));
});
