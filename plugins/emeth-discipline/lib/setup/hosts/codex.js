'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { compareVersions, sha256 } = require('../contracts');
const { readText, visitTomlValues } = require('../patch');
const { defineHost, approved, ownership, current } = require('./index');

const bodyHash = '6ecfd03ea1a54f260255f928f2c0038206dbdfc815da297f230a6eb56e08dda6';
const body = () => approved('skills/setup/assets/codex.md', bodyHash);
const pluginId = 'emeth-discipline@emeth-discipline';

// Use the same TOML AST as the patcher; a commented line or a project table
// must not accidentally enable global support.
function switches(text) {
  const result = new Map();
  visitTomlValues(text, (key, value) => {
    if (typeof value === 'boolean') result.set(JSON.stringify(key), value);
  });
  return (...key) => result.get(JSON.stringify(key));
}

function cache(root) {
  const folder = path.join(root, 'plugins/cache/emeth-discipline/emeth-discipline');
  if (!fs.existsSync(folder)) return;
  const versions = fs.readdirSync(folder, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && /^\d+\.\d+\.\d+$/.test(entry.name))
    .map(entry => entry.name).sort(compareVersions);
  if (versions.length) return path.join(folder, versions.at(-1));
}

function discover({ root, env }) {
  return { version: env.CODEX_VERSION, pluginDir: cache(root) };
}

function enabled({ root }) {
  const flag = switches(readText(path.join(root, 'config.toml')));
  return flag('plugins', pluginId, 'enabled') === true && flag('features', 'hooks') !== false &&
    flag('features', 'codex_hooks') !== false &&
    flag('hooks', 'state', pluginId + ':hooks/codex-hooks.json:session_start:0:0', 'enabled') !== false;
}

function inspect(ctx) {
  body(); // Do not advertise a missing or unapproved asset as usable.
  const [managed, reference] = ctx.targets.prompt;
  const state = ownership(ctx, reference);
  const destination = ownership(ctx, managed);
  const conflict = ['user-edit', 'user-owned'].includes(state) || ['user-edit', 'user-owned'].includes(destination);
  const system = path.join(ctx.root, 'skills/.system');
  const installed = fs.existsSync(system) ? fs.readdirSync(system, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && fs.existsSync(path.join(system, entry.name, 'SKILL.md'))).length : 0;
  const { exposedBuiltins, baseInstructionsHash } = ctx.evidence;
  return {
    items: [{
      id: 'codex.prompt', source: 'config.toml → model_instructions_file', current: state,
      evidence: /^[a-f0-9]{64}$/.test(baseInstructionsHash) ? 'measured' : state === 'absent' ? 'unconfirmed' : 'listed',
      impact: 'One common base prompt across models; model choice, developer instructions, tools, permissions, Rules and history stay separate.',
      reason: conflict ? 'Conflict: preserve user edits; replace only a selected custom reference, never its file.'
        : 'GPT-6.3 Astra reference only. Caller base instructions may override this file.',
    }],
    conflict, destination, bodyHash, builtins: {
      installed, exposed: Number.isSafeInteger(exposedBuiltins) && exposedBuiltins >= 0 ? exposedBuiltins : null,
      defaultDisable: [], reason: 'Installed skills are not exposure evidence. Keep built-ins and MCPs.',
    },
  };
}

function propose({ ids }) {
  return ids.map(id => ({ id, supported: true, content: body() + '\n', compatibility: 'common-base-only' }));
}

function verify(ctx) {
  const [managed, reference] = ctx.targets.prompt;
  const configured = current(reference).value === managed.file && current(managed).value === sha256(body() + '\n');
  const { session, baseInstructionsHash } = ctx.runtime;
  const verified = configured && session === 'new' && baseInstructionsHash === bodyHash;
  return {
    status: verified ? 'verified' : configured ? 'applied-pending-session' : ctx.entry ? 'conflict' : 'unchanged',
    configured, bodyHash, effective: verified ? 'verified' : 'unconfirmed',
    reason: 'Caller base instructions may override the file. Check the effective trimmed UTF-8 hash in a new session; resume may retain the previous prompt.',
  };
}

module.exports = defineHost('codex', { command: 'codex', discover, enabled, inspect, propose, verify });
