'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const rulesIntegrity = require('./rules-integrity.json');
const { HOSTS, ITEMS, hostRoot, targetsFor, hostKey, targetKey, sha256, redact, observation } = require('../contracts');
const { readKey, readText } = require('../patch');
const { readState, claimedElsewhere } = require('../storage');
const { activeHost } = require('../../host');

const plugin = path.resolve(__dirname, '../../..');
const pluginName = 'emeth-discipline';

function normalizeHostOptions(host, options = {}) {
  const env = options.env || process.env;
  if (host !== 'antigravity') return { ...options, env };
  return { ...options, env: { ...env,
    GEMINI_CONFIG_DIR: env.ANTIGRAVITY_CONFIG_DIR || env.GEMINI_CONFIG_DIR,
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

function approved(file, hash, root = plugin) {
  const text = readText(path.join(root, file))?.trim();
  if (!text || sha256(text) !== hash) throw new Error('Unrecognized Setup asset');
  return text;
}

function readJson(file) {
  const text = readText(file);
  return text === null ? null : JSON.parse(text.replace(/^\uFEFF/, ''));
}

// Inspect declarations and their entry points, never execute a host-provided
// command. Static presence cannot prove that a trusted hook ran in a session.
function installation(host, dir, options, discoveryOnly) {
  if (!dir || !path.isAbsolute(dir)) return {};
  const manifest = readJson(path.join(dir, '.' + host + '-plugin', 'plugin.json'));
  if (manifest?.name !== pluginName) return {};
  if (discoveryOnly) return { installed: true };
  const agy = host === 'antigravity';
  const config = agy ? 'hooks.json' : './hooks/' + host + '-hooks.json';
  const hooks = readJson(path.join(dir, config));
  const windows = (options.platform || process.platform) === 'win32';
  function entrypoint(hook) {
    if (hook.type !== 'command') return false;
    if (agy) return hook.command === 'node ./hooks/antigravity.js';
    if (host === 'claude') return hook.command === 'node' &&
      isDeepStrictEqual(hook.args, ['${CLAUDE_PLUGIN_ROOT}/hooks/run.js', '--host', 'claude']);
    return !hook.async && hook.command === 'node "${PLUGIN_ROOT}/hooks/run.js" --host codex' &&
      (!windows || hook.commandWindows === undefined || hook.commandWindows === 'node "$env:PLUGIN_ROOT\\hooks\\run.js" --host codex');
  }
  // Codex hook switches use the group and command positions in this manifest.
  const startup = [];
  if (!agy && manifest.hooks === config) {
    for (const [groupIndex, group] of (hooks?.hooks?.SessionStart || []).entries()) {
      if (group.matcher && !group.matcher.split('|').includes('startup')) continue;
      for (const [hookIndex, hook] of (group.hooks || []).entries()) {
        if (entrypoint(hook)) startup.push({ index: groupIndex + ':' + hookIndex, hook, matcher: group.matcher, windows });
      }
    }
  }
  const registered = agy ? hooks?.[pluginName]?.SessionStart?.some(entrypoint) : startup.length > 0;
  const unavailable = { installed: true, hooks: false };
  if (!registered) return unavailable;

  try {
    // Pin the tested CommonJS startup graph, including its exports and load
    // behavior. Parsing alone misses throwing modules; importing the target
    // would run a different installation's code during read-only inspection.
    if (readJson(path.join(dir, 'package.json'))?.type !== 'commonjs') return unavailable;
    const fingerprints = [dir, manifest, hooks];
    const scopes = new Set();
    for (const [file, expected] of Object.entries({ ...rulesIntegrity.shared, ...rulesIntegrity[host] })) {
      const source = path.join(dir, file);
      // Extensionless files win over .js in require(), and a nested package
      // can switch the loader even when the module bytes have not changed.
      if (fs.existsSync(source.slice(0, -3)) || sha256(readText(source)) !== expected) return unavailable;
      for (let parent = path.dirname(file); parent !== '.' && !scopes.has(parent); parent = path.dirname(parent)) {
        scopes.add(parent);
        if (fs.existsSync(path.join(dir, parent, 'package.json'))) return unavailable;
      }
      fingerprints.push([file, expected]);
    }
    // Use this Setup's renderer on the installed data. Like Rules startup,
    // ignore an unreadable language setting, but require the active language file.
    let language;
    try { language = require('../../settings').settingValue('language', options); }
    catch { language = null; }
    const { composeEmethPrompt, rulesFile } = require('../../rules-prompt');
    const models = host === 'codex' ? [undefined, 'gpt-6.2', 'gpt-6.3-astra'] : [undefined];
    const rules = ['SKILL.md', ...models.map(model => rulesFile(host, model))];
    if (language) rules.push('references/language-' + language + '.md');
    for (const name of rules) {
      const text = readText(path.join(dir, 'skills/rules', name));
      if (!text?.trim()) return unavailable;
      fingerprints.push([name, sha256(text)]);
    }
    for (const model of models) {
      const prompt = composeEmethPrompt({ host, model, pluginRoot: dir, language });
      if (!prompt.trim()) return unavailable;
      fingerprints.push(sha256(prompt));
    }
    return { installed: true, hooks: true, startup, runtimeDigest: sha256(JSON.stringify(fingerprints)) };
  } catch {
    return unavailable;
  }
}

function current(target) {
  const text = readText(target.file);
  if (target.kind === 'managed') return { exists: text !== null, value: text === null ? null : sha256(text) };
  return readKey(text, target.kind, target.key);
}

function ownership(ctx, target) {
  const owner = ctx.entry?.targets[targetKey(target)];
  let actual;
  try { actual = current(target); }
  catch (error) {
    // A read or parse failure cannot establish that an owned value is intact.
    // Use the same decision for startup, the locked recheck and status.
    if (owner) return 'user-edit';
    throw error;
  }
  if (!owner) return actual.exists ? 'user-owned' : 'absent';
  const expected = target.kind === 'managed' ? owner.lastAppliedHash : owner.lastAppliedValue;
  return actual.exists && isDeepStrictEqual(actual.value, expected) ? 'managed' : 'user-edit';
}

function ownershipConflict(entry, targets) {
  return targets.some(target => ownership({ entry }, target) === 'user-edit');
}

function defineHost(host, implementation) {
  const ids = Object.keys(ITEMS).filter(id => ITEMS[id].host === host);
  function context(options, discoveryOnly = false) {
    const normalized = normalizeHostOptions(host, options);
    const { env } = normalized;
    const root = hostRoot(host, normalized);
    const evidence = normalized.evidence?.[host] || {};
    const active = activeHost(env) === host;
    const ctx = { ...normalized, host, root, active, evidence, runtime: normalized.runtime?.[host] || {} };
    const found = implementation.discover(ctx);
    ctx.pluginDir = found.pluginDir;
    const { installed, hooks, startup, runtimeDigest } = installation(host, found.pluginDir, normalized, discoveryOnly);
    // A session can establish host presence, never global registration.
    const session = host === 'antigravity' ? env.ANTIGRAVITY_AGENT === '1' || env.ANTIGRAVITY_CONVERSATION_ID
      : host === 'codex' ? env.CODEX_THREAD_ID || env.PLUGIN_ROOT : env.CLAUDECODE === '1' || env.CLAUDE_PLUGIN_ROOT;
    const detected = Boolean(active && session) || executable(env, implementation.command) || evidence.executable === true;
    const registration = !installed || discoveryOnly ? {} : implementation.registration
      ? implementation.registration(ctx, startup) : { enabled: implementation.enabled(ctx) };
    const enabled = Boolean(registration.enabled);
    const usable = Boolean(hooks && enabled && !registration.reason && evidence.hooksTrusted !== false);
    const supported = detected && (discoveryOnly ? Boolean(installed) : usable);
    const version = found.version || evidence.version;
    ctx.discovery = {
      host, root: redact(root), detected, hostVersion: typeof version === 'string' && /^v?\d+\.\d+\.\d+$/.test(version) ? version : null,
      installed: Boolean(installed), ...(!discoveryOnly && { enabled, hooks: usable }),
      hooksTrusted: evidence.hooksTrusted === true && usable ? 'verified' : registration.trust || 'unconfirmed',
      supported, status: supported ? 'unchanged' : 'unsupported',
      reason: !detected ? 'host-not-found' : !installed ? 'emeth-not-found' : discoveryOnly ? 'inspect-required'
        : !usable ? registration.reason || 'emeth-hooks-unavailable' : 'static-only',
    };
    ctx.blocked = registration.reason;
    ctx.runtimeDigest = runtimeDigest;
    return ctx;
  }
  function failure() {
    return { host, supported: false, status: 'unsupported', reason: 'check-host-config-and-installation' };
  }
  function discover(options = {}) {
    try { return context(options, true).discovery; } catch { return failure(); }
  }
  function withOwnership(ctx) {
    ctx.targets = targetsFor(host, ctx);
    const { hosts } = readState(ctx);
    const key = hostKey(host, ctx.root);
    ctx.entry = hosts?.[key];
    ctx.claimedElsewhere = target => claimedElsewhere(hosts, key, target);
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
    if (!ctx.discovery.supported || ctx.root !== options.root) {
      return { items: [], reason: ctx.blocked, conflict: ctx.discovery.hooksTrusted === 'modified' };
    }
    if (options.ids.includes('antigravity.paseo') && !options.ids.includes('antigravity.agent')) withOwnership(ctx);
    return { hostVersion: ctx.discovery.hostVersion, runtimeDigest: ctx.runtimeDigest, items: implementation.propose(ctx) };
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

function inspectHost(host, options = {}) {
  return getHostAdapter(host).inspect(options);
}

function createHostPlanAdapter(host, options = {}) {
  const adapter = getHostAdapter(host);
  return { propose: request => adapter.propose({ ...options, ...request }) };
}

module.exports = {
  getHostAdapter, listHostAdapters, discoverAllHosts, inspectHost, createHostPlanAdapter, normalizeHostOptions,
  defineHost, current, ownership, ownershipConflict, approved, readJson, executable,
};
