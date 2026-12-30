'use strict';

const test = require('node:test');
const { hostIndependentEnv } = require('./helpers/host-environment');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const pluginRoot = path.resolve(__dirname, '../plugins/emeth-discipline');
const command = path.join(pluginRoot, 'lib/model-routing.js');
const directory = path.join(pluginRoot, 'references/model-routing');
const models = require('../plugins/emeth-discipline/references/model-routing/models.json');

function checkGuidance(result, target, file) {
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  const read = name => fs.readFileSync(path.join(directory, name), 'utf8');
  const prefix = [read('common.md'), read(file), ''].join('\n');
  assert.ok(result.stdout.startsWith(prefix));
  const bindings = result.stdout.slice(prefix.length).trim().split('\n');
  assert.equal(bindings.length, 3);
  for (const tier of ['small', 'medium', 'large']) {
    const line = bindings.find(row => row.startsWith('- ' + tier + ': '));
    const { model, effort } = models[target][tier];
    assert.ok(line.includes(model));
    if (effort) assert.ok(line.endsWith('(' + effort + ')'));
  }
}

test('model guidance uses the active host', () => {
  const env = hostIndependentEnv();
  for (const [signals, target, file] of [
    [{ CODEX_THREAD_ID: 'active-codex-session' }, 'codex', 'codex.md'],
    [{ CLAUDECODE: '1' }, 'claude', 'claude-code.md'],
    [{ PLUGIN_ROOT: pluginRoot, CLAUDE_PLUGIN_ROOT: pluginRoot }, 'codex', 'codex.md'],
    [{ ANTIGRAVITY_AGENT: '1', PLUGIN_ROOT: pluginRoot }, 'antigravity', 'antigravity.md'],
    [{ ANTIGRAVITY_CONVERSATION_ID: 'active-agy-session' }, 'antigravity', 'antigravity.md'],
  ]) {
    const result = spawnSync(process.execPath, [command], {
      cwd: __dirname, env: { ...env, ...signals }, encoding: 'utf8', windowsHide: true,
    });
    checkGuidance(result, target, file);
  }
});

test('cross-host guidance selects the target and rejects unsupported destinations', () => {
  const run = target => spawnSync(process.execPath, [command, '--host', target], {
    env: { ...hostIndependentEnv(), CODEX_THREAD_ID: 'active-codex-session' }, encoding: 'utf8', windowsHide: true,
  });
  checkGuidance(run('claude'), 'claude', 'claude-code.md');
  const unsupported = run('constructor');
  assert.notEqual(unsupported.status, 0);
  assert.equal(unsupported.stdout, '');
});
