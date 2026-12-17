'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const { hostRoot, normalizePath, physicalRoot, paseoRoots, PASEO_PROVIDER } = require('../contracts');
const { ownership, current, executable, normalizeHostOptions } = require('./index');

function retentionNotice(options, known) {
  const unknown = 'Kept the agent because a Paseo configuration could not be checked. Verify its providers before deletion.';
  try {
    for (const { root, present } of paseoRoots(options, known)) {
      // A previously visible root can disappear with a volume or be redirected.
      // Neither outcome proves that its providers have been removed.
      if ((present && !fs.existsSync(root)) || normalizePath(physicalRoot(root)) !== normalizePath(root)) return unknown;
      const { exists, value } = current({ kind: 'json', file: path.join(root, 'config.json'), key: ['agents', 'providers'] });
      if (!exists) continue;
      if (!value || typeof value !== 'object' || Array.isArray(value)) return unknown;
      for (const provider of Object.values(value)) {
        const args = provider?.command;
        if (Array.isArray(args) && args.some((arg, i) => arg === '--agent=emeth' ||
            (arg === '--agent' && args[i + 1] === 'emeth'))) {
          return 'Kept the agent because a Paseo provider still selects it.';
        }
      }
    }
  } catch { return unknown; }
}

function inspect(ctx) {
  let state;
  try { state = ownership(ctx, ctx.targets.provider[0]); }
  catch { state = 'invalid-config'; }
  return {
    id: 'antigravity.paseo', source: 'Paseo config.json → agents.providers.emeth-agy',
    supported: state !== 'invalid-config', current: state,
    evidence: ['absent', 'invalid-config'].includes(state) ? 'unconfirmed' : 'listed',
    impact: 'Requires antigravity.agent. Adds only the experimental provider. Select it for a new conversation; never switch on resume.',
    reason: state === 'invalid-config' ? 'Check Paseo config.json before registering a provider.'
      : state === 'user-owned' || state === 'user-edit' ? 'Conflict: do not overwrite this provider.'
      : 'Keep the default provider for command-sensitive tasks. Check agy and global agent discovery in the Paseo launch environment.',
  };
}

function propose(ctx) {
  // An additive provider-only selection must not point at an agent the
  // user has since modified or removed.
  const supported = ctx.ids.includes('antigravity.agent') || ownership(ctx, ctx.targets.definition[0]) === 'managed';
  return { id: 'antigravity.paseo', supported, value: structuredClone(PASEO_PROVIDER), compatibility: PASEO_PROVIDER };
}

const result = value => value === true ? 'verified' : value === false ? 'failed' : 'unconfirmed';

function conversation(evidence = {}) {
  return {
    newConversation: result(evidence.newConversation), resume: result(evidence.resume),
    cancellation: result(evidence.cancellation), permissions: result(evidence.permissions),
    palette: result(evidence.palette),
    // A reply to "/skill" isn't an attachment. Check actual USER_INPUT metadata.
    skillAttachment: result(evidence.skillMetadata?.type === 'SKILL' &&
      typeof evidence.skillMetadata.path === 'string' && /(?:^|[\\/])SKILL\.md$/.test(evidence.skillMetadata.path)
      ? true : evidence.skillMetadata === null ? false : undefined),
  };
}

function verify(ctx) {
  const target = ctx.targets.provider[0];
  let actual;
  try { actual = current(target); }
  catch { return { registration: 'failed', reason: 'check-paseo-config' }; }
  const registered = isDeepStrictEqual(actual.value, PASEO_PROVIDER);
  const env = ctx.paseoEnv;
  const launch = env && normalizeHostOptions('antigravity', { env });
  const sameRoot = launch && normalizePath(hostRoot('antigravity', launch)) === normalizePath(ctx.root);
  const agy = launch && executable(env, 'agy');
  const agentFile = ctx.targets.definition[0].file;
  const visible = sameRoot && current(ctx.targets.definition[0]).exists;
  // Never assume the current shell's PATH/home belong to the Paseo daemon.
  const selected = ctx.entry?.selectedIds.includes('antigravity.paseo');
  let discovered;
  if (selected && registered && visible && agy && ctx.paseoProbe && ownership(ctx, ctx.targets.definition[0]) === 'managed') {
    try { discovered = ctx.paseoProbe({ env, agentFile, command: [...PASEO_PROVIDER.command] })?.agentDiscovered; }
    catch { discovered = false; } // A launch failure does not erase static registration evidence.
  }
  const runtime = ctx.runtime.paseo || {};
  return {
    registration: !actual.exists && !selected ? 'absent' : result(registered),
    executable: result(agy),
    globalAgent: result(visible === false ? false : discovered),
    restart: result(runtime.restart), defaultProvider: conversation(runtime.defaultProvider),
    experimentalProvider: conversation(runtime.experimentalProvider),
    restoration: result(!actual.exists && runtime.restored === true ? true : runtime.restored === true ? false : undefined),
  };
}

module.exports = { inspect, propose, verify, retentionNotice };
