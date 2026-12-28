'use strict';

const path = require('node:path');
const { pluginVersion, sha256 } = require('../contracts');
const { registration } = require('./codex-trust');
const prompt = require('./codex-prompt');
const { defineHost, approved, ownership, current } = require('./index');

const bodyHash = '8ee74b5b3d0aa7eda035a692b896a5768cdea67694dba8437d87643bdc5707cc';
const body = ctx => approved('skills/setup/assets/codex.md', bodyHash, ctx.pluginDir);

function discover({ root, env }) {
  return { version: env.CODEX_VERSION, pluginDir: path.join(root, 'plugins/cache/emeth-discipline/emeth-discipline', pluginVersion) };
}

function inspect(ctx) {
  if (ctx.discovery.installed) body(ctx);
  const { managed, reference } = prompt.files(ctx.targets);
  const state = ownership(ctx, reference);
  const destination = ctx.claimedElsewhere(managed) ? 'other-home' : ctx.entry?.retained
    ? prompt.retainedDestination(ctx.targets, ctx.entry.retained, current(managed), ctx) : ownership(ctx, managed);
  const blocked = state === 'user-edit' || ['user-edit', 'user-owned', 'other-home'].includes(destination);
  const conflict = blocked || state === 'user-owned';
  return {
    items: [{
      id: 'codex.prompt', source: 'config.toml → model_instructions_file', current: state, supported: !blocked,
      evidence: state === 'absent' ? 'unconfirmed' : 'listed',
      impact: 'Replace model-specific defaults with one lightweight system prompt across models. Tools, permissions, developer instructions and Emeth Rules stay separate.',
      reason: destination === 'other-home' ? 'Another CODEX_HOME reserves this prompt path. Resolve its references in that home first.'
        : blocked ? 'Preserve the edited setting or existing destination file. Do not overwrite it.'
        : conflict ? 'Replace the custom reference only by explicit choice. Its file stays intact.'
        : 'For new conversations. A profile or caller may override the global prompt. Savings depend on cache use and workload.',
    }],
    conflict, destination, bodyHash,
  };
}

function propose(ctx) {
  // A selection from the earlier common-base-only prompt is not consent to this replacement.
  return ctx.ids.map(id => ({ id, supported: true, content: body(ctx) + '\n', compatibility: 'lean-base-v1' }));
}

function verify(ctx) {
  const { managed, reference } = prompt.files(ctx.targets);
  const selected = Boolean(ctx.entry?.selectedIds.length);
  const configured = selected && current(reference).value === managed.file && current(managed).value === sha256(body(ctx) + '\n');
  const { session, baseInstructionsHash } = ctx.runtime;
  const verified = configured && session === 'new' && baseInstructionsHash === bodyHash;
  return {
    status: verified ? 'verified' : configured ? 'applied-pending-session' : selected ? 'conflict' : 'unchanged',
    ...(ctx.entry?.retained && { retained: [managed.file] }),
    configured, bodyHash, effective: verified ? 'verified' : 'unconfirmed',
    reason: selected && !configured ? 'approval-required'
      : 'Check the trimmed UTF-8 prompt hash in a new conversation. A profile or caller can override the file. Resume can retain earlier instructions.',
  };
}

module.exports = defineHost('codex', { command: 'codex', discover, registration, inspect, propose, verify });
