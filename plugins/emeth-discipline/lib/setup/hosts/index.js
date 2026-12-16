'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const { HOSTS, ITEMS, hostRoot, targetsFor, hostKey, targetKey, sha256, redact, observation } = require('../contracts');
const { readKey, readText } = require('../patch');
const { readState } = require('../storage');
const { name } = require('../../host');

const plugin = path.resolve(__dirname, '../../..');
const pluginName = 'emeth-discipline';

// Wave 1's catalog is the sole path authority. Pass these normalized options to
// the transaction as well as to the adapter when using alternate launch roots.
function normalizeHostOptions(host, options = {}) {
  const env = options.env || process.env;
  if (host !== 'antigravity') return { ...options, env };
  return { ...options, env: { ...env,
    GEMINI_CONFIG_DIR: env.ANTIGRAVITY_CONFIG_DIR || env.GEMINI_CONFIG_DIR,
    PASEO_DIR: env.PASEO_CONFIG_DIR || env.PASEO_DIR,
  } };
}

function executable(env, command) {
  const extensions = process.platform === 'win32' ? ['.exe', '.cmd', '.bat', '.com'] : [''];
  for (const dir of (env.PATH || env.Path || '').split(path.delimiter)) {
    if (!path.isAbsolute(dir)) continue;
    for (const ext of extensions) {
      const file = path.join(dir, command + ext);
      try {
        fs.accessSync(file, fs.constants.X_OK);
        if (fs.statSync(file).isFile()) return true;
      } catch { /* not on this PATH entry */ }
    }
  }
  return false;
}

function approved(file, hash) {
  const text = readText(path.join(plugin, file))?.trim();
  if (!text || sha256(text) !== hash) throw new Error('Unrecognized Setup asset');
  return text;
}

function readJson(file) {
  const text = readText(file);
  return text === null ? null : JSON.parse(text.replace(/^\uFEFF/, ''));
}

// Inspect declarations and their entry points, never execute a host-provided
// command. Static presence cannot prove that a trusted hook ran in a session.
function installation(host, dir) {
  if (!dir || !path.isAbsolute(dir)) return {};
  const manifest = readJson(path.join(dir, '.' + host + '-plugin', 'plugin.json'));
  if (manifest?.name !== pluginName) return {};
  const agy = host === 'antigravity';
  const config = agy ? 'hooks.json' : './hooks/' + host + '-hooks.json';
  const hooks = readJson(path.join(dir, config));
  const registered = agy
    ? hooks?.[pluginName]?.SessionStart?.some(h => h.type === 'command' && h.command === 'node ./hooks/antigravity.js')
    : manifest.hooks === config && hooks?.hooks?.SessionStart?.some(group => group.hooks?.some(h =>
      h.type === 'command' && [h.command, ...(h.args || [])].some(arg => /\/hooks\/run\.js"?$/.test(arg))));
  const rules = host === 'claude' ? 'claude-code' : host;
  const files = ['hooks/run.js', 'lib/rules-prompt.js', 'skills/rules/SKILL.md', 'skills/rules/' + rules + '.md'];
  if (agy) files.push('hooks/antigravity.js');
  const complete = files.every(file => {
    const stat = fs.statSync(path.join(dir, file), { throwIfNoEntry: false });
    return stat?.isFile() && stat.size > 0;
  });
  return { installed: true, hooks: Boolean(registered && complete) };
}

function current(target) {
  const text = readText(target.file);
  if (target.kind === 'managed') return { exists: text !== null, value: text === null ? null : sha256(text) };
  return readKey(text, target.kind, target.key);
}

function ownership(ctx, target) {
  const actual = current(target);
  const owner = ctx.entry?.targets[targetKey(target)];
  if (!owner) return actual.exists ? 'user-owned' : 'absent';
  const expected = target.kind === 'managed' ? owner.lastAppliedHash : owner.lastAppliedValue;
  return actual.exists && isDeepStrictEqual(actual.value, expected) ? 'managed' : 'user-edit';
}

function defineHost(host, implementation) {
  const ids = Object.keys(ITEMS).filter(id => ITEMS[id].host === host);
  function context(options) {
    const normalized = normalizeHostOptions(host, options);
    const { env } = normalized;
    const root = hostRoot(host, normalized);
    const evidence = normalized.evidence?.[host] || {};
    const active = name(env, { fallback: null }) === host;
    const ctx = { ...normalized, host, root, active, evidence, runtime: normalized.runtime?.[host] || {} };
    const found = implementation.discover(ctx);
    const { installed, hooks } = installation(host, found.pluginDir);
    const session = host === 'antigravity' ? env.ANTIGRAVITY_AGENT === '1' || env.ANTIGRAVITY_CONVERSATION_ID
      : host === 'codex' ? env.CODEX_THREAD_ID || env.PLUGIN_ROOT : env.CLAUDECODE === '1' || env.CLAUDE_PLUGIN_ROOT;
    const detected = Boolean(active && session) || executable(env, implementation.command) || evidence.executable === true;
    const usable = Boolean(hooks && found.enabled && evidence.hooksTrusted !== false);
    const supported = detected && usable;
    const version = found.version || evidence.version;
    ctx.discovery = {
      host, root: redact(root), detected, hostVersion: typeof version === 'string' && /^v?\d+\.\d+\.\d+$/.test(version) ? version : null,
      installed: Boolean(installed), enabled: Boolean(installed && found.enabled), hooks: usable,
      hooksTrusted: evidence.hooksTrusted === true && usable ? 'verified' : 'unconfirmed',
      supported, status: supported ? 'unchanged' : 'unsupported',
      reason: !detected ? 'host-not-found' : !installed ? 'emeth-not-found' : !usable ? 'emeth-hooks-unavailable' : 'static-only',
    };
    ctx.pluginDir = found.pluginDir;
    return ctx;
  }
  function failure() {
    return { host, supported: false, status: 'unsupported', reason: 'check-host-config-and-installation' };
  }
  function discover(options = {}) {
    try { return context(options).discovery; } catch { return failure(); }
  }
  function withOwnership(ctx) {
    ctx.targets = targetsFor(host, ctx);
    ctx.entry = readState(ctx).hosts?.[hostKey(host, ctx.root)];
    return ctx;
  }
  function report(operation, options) {
    try {
      const ctx = withOwnership(context(options));
      const details = implementation[operation](ctx);
      if (operation === 'inspect') {
        details.items = details.items.map(item => observation({
          host, reversible: true, evidence: 'unconfirmed', ...item,
          supported: ctx.discovery.supported && item.supported !== false,
          reason: ctx.discovery.supported ? item.reason : ctx.discovery.reason,
        }));
      }
      return { ...ctx.discovery, ...details, ...(!ctx.discovery.supported && {
        status: 'unsupported', reason: ctx.discovery.reason,
      }) };
    } catch {
      const failed = failure();
      if (operation === 'inspect') failed.items = ids.map(id => observation({
        id, host, source: 'configuration', current: 'unknown', evidence: 'unconfirmed',
        impact: 'not evaluated', reason: failed.reason,
      }));
      return failed;
    }
  }
  function propose(options) {
    if (options.host !== host || options.ids.some(id => !ids.includes(id))) return { items: [] };
    const ctx = context(options);
    if (!ctx.discovery.supported || ctx.root !== options.root) return { items: [] };
    if (options.ids.includes('antigravity.paseo')) {
      // Reject a raw Wave 1 request if its physical provider target would
      // differ from the one disclosed by inspect.
      if (ctx.env.PASEO_DIR !== options.env.PASEO_DIR) return { items: [] };
      if (!options.ids.includes('antigravity.agent')) withOwnership(ctx);
    }
    return { hostVersion: ctx.discovery.hostVersion, items: implementation.propose(ctx) };
  }
  return { host, discover, inspect: options => report('inspect', options), propose, verify: options => report('verify', options) };
}

function getHostAdapter(host) {
  if (!HOSTS.includes(host)) throw new Error('Unsupported Setup host');
  return require('./' + host);
}

function listHostAdapters() {
  return HOSTS.map(getHostAdapter);
}

function discoverAllHosts(options) {
  return listHostAdapters().map(adapter => adapter.discover(options));
}

function inspectHost(host, options) {
  return getHostAdapter(host).inspect(options);
}

function createHostPlanAdapter(host, options = {}) {
  const adapter = getHostAdapter(host);
  return { propose: request => adapter.propose({ ...options, ...request }) };
}

module.exports = {
  getHostAdapter, listHostAdapters, discoverAllHosts, inspectHost, createHostPlanAdapter, normalizeHostOptions,
  defineHost, current, ownership, approved, readJson, executable,
};
