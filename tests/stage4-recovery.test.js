'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const { stage4Fixture, installedSetup } = require('./helpers/stage4-fixture');
const { PASEO_PROVIDER, hostRoot, hostKey, sha256 } = require('../plugins/emeth-discipline/lib/setup/contracts');
const { readText, readKey, patchKey, atomicWrite } = require('../plugins/emeth-discipline/lib/setup/patch');
const { createPlan } = require('../plugins/emeth-discipline/lib/setup/plan');
const { readState, withSetupLock, applyPlan, restoreSelections } = require('../plugins/emeth-discipline/lib/setup/state');
const { recoverFromJournal } = require('../plugins/emeth-discipline/lib/setup/recovery');

const agent = 'antigravity.agent';
const registration = 'antigravity.paseo';
const experimental = { host: 'antigravity', select: [agent, registration] };
const providerKey = ['agents', 'providers', 'emeth-agy'];
const read = file => fs.readFileSync(file, 'utf8');
const write = (file, text) => fs.writeFileSync(file, text, 'utf8');
const keyValue = file => readKey(readText(file), 'json', providerKey).value;
const setupDir = path.resolve(__dirname, '../plugins/emeth-discipline/lib/setup');

function fixture(t) {
  const f = stage4Fixture(t);
  const { definition: [managed], provider: [config] } = f.targets('antigravity');
  const options = {
    ...f.options, pluginVersion: '1.0.0',
    adapter: {
      propose({ ids, selectedIds }) {
        return {
          hostVersion: 'host-1',
          items: ids.map(id => ({
            id, supported: true, content: 'managed instructions\n',
            value: id.startsWith('claude.skill.') ? 'name-only'
              : selectedIds.includes('claude.no-glob-grep') ? 'emeth-discipline:emeth-no-glob-grep' : 'emeth-discipline:emeth',
          })),
        };
      },
    },
  };
  const plan = (request = experimental, opts = options) => createPlan(request, opts);
  function apply(request = experimental, opts = options) {
    const approved = plan(request, opts);
    assert.ok(approved.planDigest, JSON.stringify(approved));
    return applyPlan({ ...request, expect: approved.planDigest }, opts);
  }
  function entry(host = 'antigravity') {
    return readState(options).hosts[hostKey(host, hostRoot(host, options))];
  }
  return { ...f, managed: managed.file, config: config.file, options, plan, apply, entry };
}

const instruction = ['model_instructions_file'];

test('TOML uses parsed top-level ranges, preserving BOM, CRLF, comments, literals, arrays and nested tables', () => {
  const unrelated = [
    '# keep', 'model = "원본"', 'notes = """', 'model_instructions_file = "fake"', '"""',
    'array = [1, 2, # trailing', '  3]', '[profiles.alpha]', 'model_instructions_file = "profile"',
    '[[servers]]', 'name = "one"', '[[servers]]', 'name = "two"', '',
  ].join('\r\n');
  const source = '\uFEFF' + unrelated;
  assert.deepEqual(readKey(source, 'toml', instruction), { exists: false, missingAt: 0 });
  const inserted = patchKey(source, 'toml', instruction, 'C:\\기존\\file.md');
  assert.equal(inserted, '\uFEFFmodel_instructions_file = "C:\\\\기존\\\\file.md"\r\n' + unrelated);
  assert.equal(patchKey(inserted, 'toml', instruction, undefined), source);
  const quoted = '"model_instructions_file"  = \'before\'  # retained\n[profile]\nx=true\n';
  assert.equal(patchKey(quoted, 'toml', instruction, 'after'), quoted.replace("'before'", '"after"'));
  for (const bad of [
    'a=1\na=2', 'a="open', '[table', 'arr=[1,,2]', 'a = true # x\n["a"]', 'a = 01',
    'model_instructions_file.x = 1', '[model_instructions_file]', 'model_instructions_file = 42',
    'model_instructions_file="x"\n"model_instructions_file"="y"', '[x]\na=1\na=2',
  ]) assert.throws(() => patchKey(bad, 'toml', instruction, 'hidden'), /Malformed/, bad);
});

test('R3 TOML integers use exact signed 64-bit bounds in arrays, inline tables and scalar values', () => {
  const valid = 'limits=[-9223372036854775808, 9_223_372_036_854_775_807, 0x7fff_ffff_ffff_ffff]\r\n';
  const inserted = patchKey(valid, 'toml', instruction, 'managed.md');
  assert.equal(patchKey(inserted, 'toml', instruction, undefined), valid);
  for (const text of ['x=9223372036854775808', 'x=[-9_223_372_036_854_775_809]', 'x={nested=0x8000000000000000}']) {
    assert.throws(() => patchKey(text, 'toml', instruction, 'managed.md'), /Malformed/, text);
  }
});

test('strict JSON rejects duplicate decoded names and ambiguous paths, preserving unrelated lexemes', () => {
  const key = ['agents', 'providers', 'emeth-agy'];
  const src = '\uFEFF{\r\n\t"large": 900719925474099312345,\r\n\t"agents": {"providers": {"other": [1,"a\\u0062"]}}\r\n}\r\n';
  const provider = { command: ['agy', 'acp'] };
  const edited = patchKey(src, 'json', key, provider);
  assert.deepEqual(readKey(edited, 'json', key).value, provider);
  assert.doesNotMatch(edited, /(?<!\r)\n/);
  assert.equal(patchKey(edited, 'json', key, undefined), src);
  for (const bad of ['', 'null', '[]', '{"a":1,}', '{"agents":null}', '{"agents":[]}',
    '{"agents":{},"ag\\u0065nts":{}}', '{"agents":{"providers":{},"providers":{}}}']) {
    assert.throws(() => patchKey(bad, 'json', key, provider), /Malformed/);
  }
  const empty = patchKey('{}', 'json', key, provider);
  assert.equal(patchKey(empty, 'json', key, undefined, 0), '{}');
  const nested = patchKey('{"a":1}', 'json', ['__proto__', 'x'], true);
  assert.equal(readKey(nested, 'json', ['__proto__', 'x']).value, true);
  assert.equal({}.x, undefined);
});

test('a rejected temp or a changed destination cannot replace the old file; a successful write verifies twice', t => {
  const f = fixture(t);
  write(f.config, 'original');
  assert.throws(() => atomicWrite(f.config, 'new', () => { throw new Error('reject'); }), /reject/);
  assert.equal(read(f.config), 'original');
  assert.throws(() => atomicWrite(f.config, 'new', () => write(f.config, 'concurrent')), /changed/);
  assert.equal(read(f.config), 'concurrent');
  let checks = 0;
  atomicWrite(f.config, 'accepted', text => { checks++; assert.equal(text, 'accepted'); });
  assert.equal(checks, 2);
  assert.deepEqual(fs.readdirSync(f.env.PASEO_DIR), ['config.json']);
  fs.writeFileSync(f.config, Buffer.from([0xff, 0xfe, 0x41]));
  assert.throws(() => readText(f.config));
});

test('plan digest binds exact config bytes, installed content and normalized root; tampering never mutates files', t => {
  const f = fixture(t);
  write(f.config, '{"api_key":"do-not-expose"}\n');
  fs.rmdirSync(f.paths.dir);
  const plan = f.plan();
  assert.match(plan.planDigest, /^[a-f0-9]{64}$/);
  assert.equal(plan.planDigest, f.plan().planDigest);
  assert.doesNotMatch(JSON.stringify(plan), /do-not-expose|managed instructions/);
  const changed = { ...f.options, adapter: { propose: () => ({
    hostVersion: 'host-1', items: [{ id: agent, supported: true, content: 'replacement' }, { id: registration, supported: true }],
  }) } };
  assert.notEqual(f.plan(experimental, changed).planDigest, plan.planDigest);
  assert.equal(applyPlan({ ...experimental, expect: plan.planDigest }, changed).reason, 'replan');
  assert.equal(applyPlan({ ...experimental, expect: 'fake' }, f.options).status, 'conflict');
  assert.equal(applyPlan(experimental, f.options).status, 'conflict');
  const updated = ' ' + read(f.config);
  write(f.config, updated);
  const result = applyPlan({ ...experimental, expect: plan.planDigest }, f.options);
  assert.equal(result.reason, 'replan');
  assert.notEqual(result.planDigest, plan.planDigest);
  assert.equal(read(f.config), updated);
  assert.equal(fs.existsSync(f.paths.dir), false);
});

test('restore keeps a user-edited reference until explicit release, and never erases edited managed content', t => {
  for (const edited of ['config', 'managed']) {
    const f = fixture(t);
    f.apply();
    const changed = edited === 'config' ? patchKey(read(f.config), 'json', providerKey, 'custom') : 'user content';
    write(f[edited], changed);
    const state = read(f.paths.state);
    assert.equal(restoreSelections({ host: 'antigravity' }, f.options).status, 'conflict');
    assert.equal(restoreSelections({ host: 'antigravity', release: [] }, f.options).status, 'conflict');
    assert.equal(read(f.paths.state), state);
    assert.equal(read(f[edited]), changed);
    assert.equal(restoreSelections({ ...experimental, release: experimental.select }, f.options).status, 'applied-pending-session');
    assert.equal(read(f[edited]), changed);
    assert.equal(f.entry(), undefined);
  }
});

// Kill the real writer at the rename boundary, leaving the PID lock and journal
// intact. Recovery must not depend on a finally block in the failed process.
function interrupt(f, destination, phase = 'after', command = 'apply') {
  const child = spawnSync(process.execPath, ['-e', [
    "const fs = require('node:fs');",
    "const { createPlan } = require('./plan');",
    "const { applyPlan, restoreSelections } = require('./state');",
    "const options = { adapter: { propose: ({ ids }) => ({ items: ids.map(id => ({ id, supported: true, content: 'pending' })) }) } };",
    'const request = ' + JSON.stringify(experimental) + ';',
    'const expect = createPlan(request, options).planDigest;',
    'const rename = fs.renameSync;',
    'fs.renameSync = (from, to) => {',
    '  if (to === process.env.INTERRUPT && process.env.PHASE === "before") process.exit(41);',
    '  rename(from, to);',
    '  if (to === process.env.INTERRUPT) process.exit(41);',
    '};',
    command === 'restore' ? 'console.error(restoreSelections(request, options));'
      : 'console.error(applyPlan({ ...request, expect }, options));',
  ].join('\n')], { cwd: setupDir, env: { ...f.env, INTERRUPT: destination, PHASE: phase }, encoding: 'utf8', windowsHide: true });
  assert.equal(child.status, 41, child.stderr);
  assert.ok(fs.existsSync(f.paths.lock) && fs.existsSync(f.paths.journal));
}

for (const step of ['apply', 'rollback']) test('P4 recovery removes only the credential-bearing temp from ' + step, t => {
  const f = fixture(t);
  const original = '{"api_key":"SYNTHETIC_SECRET"}\n';
  write(f.config, original);
  const unrelated = path.join(f.env.PASEO_DIR, '.emeth-unrelated.tmp');
  if (step === 'rollback') write(unrelated, 'not owned');
  const before = fs.readdirSync(f.env.PASEO_DIR);
  if (step === 'rollback') interrupt(f, f.config);
  interrupt(f, f.config, 'before', step === 'rollback' ? 'restore' : 'apply');
  const extra = fs.readdirSync(f.env.PASEO_DIR).filter(name => !before.includes(name));
  assert.equal(extra.length, 1);
  assert.match(read(path.join(f.env.PASEO_DIR, extra[0])), /SYNTHETIC_SECRET/);
  const journal = read(f.paths.journal);
  assert.doesNotMatch(journal, /SYNTHETIC_SECRET/);
  assert.equal(recoverFromJournal(f.options).status, 'rolled-back');
  assert.equal(read(f.config), original);
  assert.deepEqual(fs.readdirSync(f.env.PASEO_DIR), before);
  if (step === 'rollback') assert.equal(read(unrelated), 'not owned');
  else assert.deepEqual(fs.readdirSync(f.env.PASEO_DIR), ['config.json']);
  assert.ok(journal.includes(extra[0]), 'persist the transaction temp path before the write');
});

for (const guide of ['installed', 'edited', 'legacy']) test('P5 a blocked first install allows other hosts and release: ' + guide, t => {
  const f = installedSetup(t, 'all');
  const config = f.targets('antigravity').provider[0].file;
  const original = '{"agents":{"providers":{}}}';
  write(config, original);
  interrupt(f, config);
  const note = path.join(f.paths.recovery, 'antigravity.md');
  if (guide === 'edited') {
    fs.mkdirSync(f.paths.recovery, { recursive: true });
    write(note, 'my own recovery instructions');
  }
  if (guide === 'legacy') {
    const { schemaVersion, transactionId, host, root, entries } = JSON.parse(read(f.paths.journal));
    write(f.paths.journal, JSON.stringify({ schemaVersion, transactionId, host, root, entries }));
    if (fs.existsSync(note)) fs.unlinkSync(note);
  }
  const edited = patchKey(read(config), 'json', providerKey, { label: 'personal' });
  write(config, edited);
  const blocked = f.cli('restore', '--host', 'antigravity');
  assert.equal(blocked.status, 'recovery-needed');
  const status = f.cli('status', '--host', 'antigravity');
  assert.equal(status.interruptedHost, 'antigravity');
  assert.ok(status.recoveryGuide, 'an interrupted first install needs a manual recovery guide');
  assert.match(read(status.recoveryGuide), /agents\.providers\.emeth-agy: Delete this newly added key/);
  assert.equal(blocked.recoveryGuide, status.recoveryGuide);
  if (guide === 'edited') assert.notEqual(status.recoveryGuide, note);
  assert.match(blocked.action, /--release/);
  const journal = read(f.paths.journal);
  f.apply('claude', '--select', 'claude.agent');
  assert.deepEqual(f.cli('status', '--host', 'claude').selectedIds, ['claude.agent']);
  assert.equal(read(f.paths.journal), journal);
  assert.equal(read(config), edited);
  const released = f.cli('restore', '--host', 'antigravity', '--release', ...(guide === 'legacy' ? [agent, registration] : []));
  assert.equal(released.status, 'applied-pending-session');
  assert.equal(read(config), edited);
  if (guide === 'edited') assert.equal(read(note), 'my own recovery instructions');
  assert.equal(fs.existsSync(f.paths.journal), false);
  assert.deepEqual(f.cli('status', '--host', 'antigravity').selectedIds, []);
  assert.equal(f.cli('plan', '--host', 'antigravity', '--select', agent, registration).reason, 'user-owned');
  assert.equal(f.cli('restore', '--host', 'claude').status, 'applied-pending-session');
});

test('recovery reverses only intended changes after a crash, retaining unrelated user edits and no raw config backup', t => {
  const f = fixture(t);
  const before = '{"token":"private"}\n';
  write(f.config, before);
  interrupt(f, f.config);
  assert.deepEqual(keyValue(f.config), PASEO_PROVIDER);
  const journal = JSON.parse(read(f.paths.journal));
  assert.deepEqual(journal.entries.map(e => e.kind), ['managed', 'json']);
  assert.equal(journal.entries[1].preHash, sha256(before));
  assert.equal(journal.entries[1].postHash, sha256(read(f.config)));
  assert.doesNotMatch(read(f.paths.journal), /token|private/);
  write(f.config, patchKey(read(f.config), 'json', ['unrelated'], true));
  assert.equal(recoverFromJournal(f.options).status, 'rolled-back');
  assert.deepEqual(JSON.parse(read(f.config)), { token: 'private', unrelated: true });
  for (const file of [f.paths.lock, f.paths.journal, f.managed, f.paths.state]) assert.equal(fs.existsSync(file), false);
  assert.equal(recoverFromJournal(f.options).status, 'unchanged');
});

test('a crash before the config rename rolls back only the managed file; after state commit it keeps both', t => {
  const early = fixture(t);
  interrupt(early, early.managed);
  assert.equal(fs.existsSync(early.config), false);
  assert.equal(recoverFromJournal(early.options).status, 'rolled-back');
  assert.equal(fs.existsSync(early.managed), false);
  const late = fixture(t);
  interrupt(late, late.paths.state);
  assert.equal(recoverFromJournal(late.options).status, 'unchanged');
  assert.deepEqual(keyValue(late.config), PASEO_PROVIDER);
  assert.equal(read(late.managed), 'pending');
  assert.equal(fs.existsSync(late.paths.journal), false);
});

test('recovery retains an intervening user edit and leaves the journal unresolved', t => {
  const f = fixture(t);
  interrupt(f, f.config);
  write(f.config, patchKey(read(f.config), 'json', providerKey, 'personal'));
  const result = recoverFromJournal(f.options);
  assert.equal(result.status, 'recovery-needed');
  assert.deepEqual(result.unresolved, [providerKey]);
  assert.equal(keyValue(f.config), 'personal');
  assert.ok(fs.existsSync(f.paths.journal));
  assert.equal(f.plan().status, 'recovery-needed');
  assert.equal(restoreSelections({ host: 'antigravity' }, f.options).status, 'recovery-needed');
  assert.equal(keyValue(f.config), 'personal');
});

test('unsupported future state or journal is strictly read-only', t => {
  const f = fixture(t);
  const future = '{"schemaVersion":99,"untouched":true}';
  write(f.paths.state, future);
  assert.equal(f.plan().status, 'unsupported');
  assert.equal(applyPlan(experimental, f.options).status, 'unsupported');
  assert.equal(restoreSelections({ host: 'antigravity' }, f.options).status, 'unsupported');
  assert.deepEqual(fs.readdirSync(f.paths.dir), ['state.json']);
  assert.equal(read(f.paths.state), future);
  write(f.paths.journal, future);
  assert.equal(recoverFromJournal(f.options).status, 'unsupported');
  assert.equal(read(f.paths.journal), future);
  assert.equal(fs.existsSync(f.config), false);
});

test('global lock defers startup immediately, with no nested writes or adapter calls', t => {
  const f = fixture(t);
  f.apply();
  const state = read(f.paths.state);
  let observed = false;
  const result = withSetupLock(() => applyPlan(experimental, {
    ...f.options, refresh: true, adapter: { propose() { observed = true; } },
  }), f.options);
  assert.deepEqual(result, { status: 'unchanged', deferred: true });
  assert.equal(observed, false);
  assert.equal(read(f.paths.state), state);
  assert.equal(fs.existsSync(f.paths.lock), false);
});

test('unowned and aliased managed destinations cannot be commandeered, including with replacement approval', t => {
  const f = fixture(t);
  const outside = path.join(f.root, 'outside');
  fs.mkdirSync(outside);
  fs.symlinkSync(outside, path.dirname(f.managed), process.platform === 'win32' ? 'junction' : 'dir');
  assert.equal(f.plan().status, 'conflict');
  assert.deepEqual(fs.readdirSync(outside), []);
  fs.unlinkSync(path.dirname(f.managed));
  fs.mkdirSync(path.dirname(f.managed));
  write(f.managed, 'not ours');
  assert.equal(f.plan({ ...experimental, replace: experimental.select }).reason, 'user-owned');
  assert.equal(read(f.managed), 'not ours');
  assert.equal(fs.existsSync(f.config), false);
});

test('startup rejects new capabilities and changed destinations while keeping independent hosts and items usable', t => {
  const f = fixture(t);
  f.apply();
  const claude = { host: 'claude', select: ['claude.agent', 'claude.skill.simplify'] };
  f.apply(claude);
  const changed = { ...f.options, refresh: true, pluginVersion: '1.1.0',
    adapter: { propose: () => ({ items: [{ id: agent, supported: true,
      content: 'other', compatibility: { tools: ['extra'] } }, { id: registration, supported: true }] }) } };
  const state = read(f.paths.state);
  assert.equal(applyPlan(experimental, changed).reason, 'approval-required');
  assert.equal(read(f.managed), 'managed instructions\n');
  assert.equal(applyPlan(experimental, { ...changed, env: { ...f.env, GEMINI_CONFIG_DIR: path.join(f.home, 'other') } }).status, 'unchanged');
  assert.equal(read(f.paths.state), state);
  const settings = f.targets('claude').agent[0].file;
  write(settings, patchKey(read(settings), 'json', ['agent'], 'custom'));
  const refresh = { ...f.options, refresh: true, pluginVersion: '1.2.0' };
  assert.equal(applyPlan({ host: 'claude', select: ['claude.agent'] }, refresh).status, 'conflict');
  assert.equal(applyPlan({ host: 'claude', select: ['claude.skill.simplify'] }, refresh).status, 'applied-pending-session');
  assert.equal(JSON.parse(read(settings)).agent, 'custom');
  assert.equal(f.entry('claude').lastPluginVersion, '1.2.0');
  assert.equal(f.entry().lastPluginVersion, '1.0.0');
});
