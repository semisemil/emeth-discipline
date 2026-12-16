'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { sha256 } = require('../contracts');
const { readText, readKey } = require('../patch');
const { defineHost, readJson, current, ownership, executable } = require('./index');

const bodyHash = 'e9e13c31e689fcb9b7bb0529371440a9ea8459557c627be90278f385426c46d1';
const pluginId = 'emeth-discipline@emeth-discipline';
const searches = { 'claude.no-glob': 'Glob', 'claude.no-grep': 'Grep' };
const overrides = { simplify: 'user-invocable-only', dataviz: 'name-only' };
const skills = Object.keys(overrides);

function discover({ root, active, env }) {
  const settings = readText(path.join(root, 'settings.json'));
  const live = active && env.CLAUDE_PLUGIN_ROOT;
  const registered = readJson(path.join(root, 'plugins/installed_plugins.json'))?.plugins?.[pluginId];
  const installed = registered?.find(record => record.scope === 'user');
  const enabled = readKey(settings, 'json', ['enabledPlugins', pluginId]).value ?? Boolean(live);
  return {
    version: env.CLAUDE_CODE_VERSION, pluginDir: live || installed?.installPath,
    enabled: enabled === true && readKey(settings, 'json', ['disableAllHooks']).value !== true,
  };
}

// Validate the installed profile, not just this copy of Setup. All four files
// share one body, with a closed set of tool exclusions and no tool allow-list.
// Antigravity also scans agents/. Both false flags keep the Claude profiles
// out of its main-agent and subagent lists, including before Setup and after restore.
function profile(ctx, ids) {
  const tools = Object.keys(searches).filter(id => ids.includes(id)).map(id => searches[id]);
  const name = tools.length ? 'emeth-no-' + tools.join('-').toLowerCase() : 'emeth';
  const text = ctx.pluginDir && readText(path.join(ctx.pluginDir, 'agents', name + '.md'));
  const match = text && /^---\nname: ([\w-]+)\nmainAgent: false\nsubagent: false\ndescription: [^\n]+\n([\s\S]*?)---\n([\s\S]*)$/.exec(text.replace(/\r\n/g, '\n'));
  const restrictions = tools.length ? 'disallowedTools:\n' + tools.map(tool => '  - ' + tool + '\n').join('') : '';
  const valid = Boolean(match && match[1] === name && match[2] === restrictions && sha256(match[3].trim()) === bodyHash);
  return { valid, value: 'emeth-discipline:' + name, tools, text };
}

function searchChecks(ctx, tool) {
  const evidence = ctx.evidence[tool] || {};
  const checks = {
    replacement: executable(ctx.env, 'rg') && evidence.replacement === true,
    shell: ['bash', 'pwsh', 'powershell', 'sh'].some(shell => executable(ctx.env, shell)) && evidence.shell === true,
    permissions: evidence.permissions === true, hiddenPaths: evidence.hiddenPaths === true,
    excludedPaths: evidence.excludedPaths === true, pathHandling: evidence.pathHandling === true,
    exposure: Number.isSafeInteger(evidence.startupTokens) && evidence.startupTokens > 0,
  };
  return { ...checks, eligible: ctx.discovery.supported && Object.values(checks).every(Boolean) };
}

function userSkill(root, skill) {
  return fs.existsSync(path.join(root, 'skills', skill, 'SKILL.md')) ||
    fs.existsSync(path.join(root, 'commands', skill + '.md'));
}

function inspect(ctx) {
  const agent = ownership(ctx, ctx.targets.agent[0]);
  const conflict = agent === 'user-owned' || agent === 'user-edit';
  const selected = ctx.entry?.selectedIds || [];
  const items = [{
    id: 'claude.agent', source: 'settings.json → agent', current: agent,
    supported: profile(ctx, []).valid, evidence: agent === 'absent' ? 'unconfirmed' : 'listed',
    impact: 'Sets emeth-discipline:emeth as main agent, inheriting tools. Full removal restores the original agent or deletes the new key.',
    reason: conflict ? 'Conflict: replacing the current agent requires a separate explicit choice.' : 'Static candidate; verify runtime precedence separately.',
  }];
  const search = {};
  for (const [id, tool] of Object.entries(searches)) {
    const checks = searchChecks(ctx, tool);
    const valid = profile(ctx, [...selected, id]).valid;
    search[tool] = { ...checks, eligible: checks.eligible && valid };
    items.push({
      id, source: 'Claude Code → ' + tool, current: selected.includes(id) ? 'selected' : 'not-selected',
      supported: valid, evidence: checks.exposure ? 'measured' : ctx.evidence[tool]?.listed === true ? 'listed' : 'unconfirmed',
      impact: 'Requires claude.agent. Shares the agent key; removing all exclusions returns to emeth-discipline:emeth.',
      reason: search[tool].eligible ? 'Replacement and startup exposure checked for ' + (tool === 'Glob' ? 'file names.' : 'file contents.')
        : 'Keep until replacement search, executable shell, permissions, hidden/excluded paths and startup exposure are confirmed.',
    });
  }
  for (const skill of skills) {
    const target = ctx.targets[skill][0];
    const value = current(target).value;
    const shadowed = userSkill(ctx.root, skill);
    items.push({
      supported: !shadowed,
      id: 'claude.skill.' + skill, source: 'settings.json → skillOverrides.' + skill,
      current: ['name-only', 'user-invocable-only', 'off', 'on'].includes(value) ? value : ownership(ctx, target),
      evidence: ctx.evidence[skill]?.listed === true ? 'listed' : 'unconfirmed',
      impact: 'Keep by default. Explicit selection sets ' + overrides[skill] + '.',
      reason: shadowed ? 'Keep the same-named user skill or command untouched.'
        : skill === 'simplify' ? 'Consider manual invocation (user-invocable-only) when Emeth covers simplification.'
        : 'Preserve dataviz specialization; general UI guidance is not equivalent.',
    });
  }
  return {
    items, conflict, search, bodyHash,
    staticProfiles: [[], ['claude.no-glob'], ['claude.no-grep'], Object.keys(searches)].map(ids => {
      const { value, valid } = profile(ctx, ids);
      return { name: value, valid };
    }),
    unselectedSession: 'Plugin agent descriptions may be visible without selection. Check actual startup overhead; profile count is not token cost.',
    runtime: 'Account execution and Paseo Claude SDK preset precedence require separate checks.',
  };
}

function propose(ctx) {
  const agent = profile(ctx, ctx.selectedIds);
  return ctx.ids.map(id => {
    if (id.startsWith('claude.skill.')) {
      const skill = id.slice('claude.skill.'.length);
      return { id, supported: !userSkill(ctx.root, skill), value: overrides[skill] };
    }
    if (id === 'claude.agent') return {
      id, supported: agent.valid, value: agent.value, content: agent.text, compatibility: agent.tools,
    };
    return { id, supported: agent.valid, compatibility: searches[id] };
  });
}

function verify(ctx) {
  const ids = ctx.entry?.selectedIds || [];
  const agent = profile(ctx, ids);
  const selected = ids.includes('claude.agent');
  const configured = ids.length > 0 && (!selected || (agent.valid && current(ctx.targets.agent[0]).value === agent.value)) &&
    skills.every(skill => !ids.includes('claude.skill.' + skill) ||
      (!userSkill(ctx.root, skill) && current(ctx.targets[skill][0]).value === overrides[skill]));
  const live = ctx.runtime;
  const account = configured && live.session === 'new' && live.account === true &&
    (!selected || (live.agent === agent.value && live.bodyHash === bodyHash &&
      agent.tools.every(tool => live.excludedTools?.includes(tool)))) &&
    skills.every(skill => !ids.includes('claude.skill.' + skill) || live.skillOverrides?.[skill] === overrides[skill]);
  const paseo = account && live.paseoPresetChecked === true;
  return {
    status: !ids.length ? 'unchanged' : !configured ? 'conflict'
      : account && (live.client !== 'paseo' || paseo) ? 'verified' : 'applied-pending-session',
    configured, profileValid: agent.valid, account: account ? 'verified' : 'unconfirmed',
    paseoSdkPrecedence: paseo ? 'verified' : 'unconfirmed',
    unselectedSessionOverhead: Number.isSafeInteger(live.unselectedSessionTokens) && live.unselectedSessionTokens >= 0
      ? live.unselectedSessionTokens : null,
  };
}

module.exports = defineHost('claude', { command: 'claude', discover, inspect, propose, verify });
