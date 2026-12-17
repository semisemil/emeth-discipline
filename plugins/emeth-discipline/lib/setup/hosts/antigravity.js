'use strict';

const path = require('node:path');
const { sha256 } = require('../contracts');
const { readKey, readText } = require('../patch');
const { defineHost, approved, ownership, current } = require('./index');
const paseo = require('./paseo');

const bodyHash = 'abcb5b260aaff3e25b6b5ed2b2a2700a6114c597c876ab1ceaa9379c359bee25';
const tools = ['schedule', 'read_file', 'write_file', 'edit_file', 'run_command', 'manage_task',
  'ask_question', 'search_web', 'invoke_subagent', 'manage_subagents', 'send_message'];
const missingCommands = ['goal', 'compact', 'browser', 'teamwork', 'boost',
  'agy-customizations', 'antigravity-guide', 'run-workflow', 'swarm'];
const flags = ['mainAgent: true', 'subagent: false', 'excludeDefaultComponents: true'];

function definition() {
  return ['---', 'name: emeth', 'description: General-purpose coding agent.', ...flags,
    'tools:', ...tools.map(tool => '  - ' + tool), '---', '',
    approved('skills/setup/assets/antigravity.md', bodyHash), ''].join('\n');
}

function discover({ root, env }) {
  return { version: env.ANTIGRAVITY_VERSION, pluginDir: path.join(root, 'plugins', 'emeth-discipline') };
}

function enabled({ root, evidence }) {
  const settings = readText(path.join(root, 'config.json'));
  return readKey(settings, 'json', ['plugins', 'emeth-discipline', 'enabled']).value !== false && evidence.enabled !== false;
}

function inspect(ctx) {
  definition(); // Validate the distributed asset before offering it.
  const state = ownership(ctx, ctx.targets.definition[0]);
  return {
    experimental: true, bodyHash, tools: [...tools],
    acp: {
      referenceVersion: '1.5.31', versionMatches: ctx.discovery.hostVersion === '1.5.31',
      missingCommands: [...missingCommands], count: missingCommands.length,
      reason: 'Observed in pure ACP with schedule and no copied skills. Listing schedule does not verify scheduling. Palette absence does not prove a feature is removed.',
    },
    items: [{
      id: 'antigravity.agent', source: 'Antigravity → agents/emeth.md', current: state,
      evidence: state === 'absent' ? 'unconfirmed' : 'listed',
      impact: 'Experimental main agent only. Excludes default components including default tools. Nine ACP names missing in the reference comparison.',
      reason: state === 'user-owned' || state === 'user-edit' ? 'Conflict: preserve this agent file.'
        : 'Global discovery does not select the agent. Compare the explicit tool list with the installed version; keep the default provider.',
    }, paseo.inspect(ctx)],
  };
}

function propose(ctx) {
  return ctx.ids.map(id => id === 'antigravity.paseo' ? paseo.propose(ctx) : {
    id, supported: true, content: definition(), compatibility: { flags, tools },
  });
}

function verify(ctx) {
  const configured = current(ctx.targets.definition[0]).value === sha256(definition());
  const connection = paseo.verify(ctx);
  const selected = ctx.entry?.selectedIds.includes('antigravity.paseo');
  const registered = connection.registration === 'verified';
  const verified = ctx.runtime.session === 'new' && ctx.runtime.agent === 'emeth' && ctx.runtime.bodyHash === bodyHash;
  const integrated = !selected || (['registration', 'restart', 'executable', 'globalAgent'].every(k => connection[k] === 'verified')
    && [connection.defaultProvider, connection.experimentalProvider].every(checks =>
      Object.values(checks).every(value => value === 'verified')));
  return {
    status: !configured ? ctx.entry ? 'conflict' : 'unchanged' : selected && !registered ? 'conflict'
      : verified && integrated ? 'verified' : 'applied-pending-session',
    experimental: true, configured, paseo: connection,
  };
}

module.exports = defineHost('antigravity', { command: 'agy', discover, enabled, inspect, propose, verify });
