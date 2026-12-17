'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { compileFunction } = require('node:vm');
const { isDeepStrictEqual } = require('node:util');
const { HOSTS, ITEMS, hostRoot, targetsFor, hostKey, targetKey, sha256, redact, observation } = require('../contracts');
const { readKey, readText } = require('../patch');
const { readState } = require('../storage');
const { activeHost } = require('../../host');

const plugin = path.resolve(__dirname, '../../..');
const pluginName = 'emeth-discipline';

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
    if (host === 'claude') return hook.command === 'node' && hook.args?.[0] === '${CLAUDE_PLUGIN_ROOT}/hooks/run.js';
    return hook.command === 'node "${PLUGIN_ROOT}/hooks/run.js"' &&
      (!windows || hook.commandWindows === undefined || hook.commandWindows === 'node "$env:PLUGIN_ROOT\\hooks\\run.js"');
  }
  const registered = agy ? hooks?.[pluginName]?.SessionStart?.some(entrypoint)
    : manifest.hooks === config && hooks?.hooks?.SessionStart?.some(group =>
      (!group.matcher || group.matcher.split('|').includes('startup')) && group.hooks?.some(entrypoint));
  const unavailable = { installed: true, hooks: false };
  if (!registered) return unavailable;

  // Check the installed SessionStart dependency chain without importing code
  // from a different installation or treating optional notices as Rules.
  const rules = host === 'claude' ? 'claude-code' : host;
  const files = [
    'hooks/run.js', 'lib/rules-runtime.js', 'lib/rules-prompt.js', 'lib/rules-state.js', 'lib/host.js',
    'lib/settings.js', 'lib/file-lock.js', 'lib/document-roots.js', 'dashboard/registry.js',
    'skills/architecture-memory/scripts/storage.js', 'skills/rules/SKILL.md', 'skills/rules/' + rules + '.md',
    'lib/work-records-policy.js', 'skills/issue-ledger/lib/issue-model.js',
  ];
  if (host === 'codex') files.push('skills/rules/codex-gpt-6.2.md', 'skills/rules/codex-gpt-6.3-astra.md');
  if (agy) files.push('hooks/antigravity.js');
  try {
    for (const file of files) {
      const source = path.join(dir, file);
      const stat = fs.statSync(source);
      if (!stat.isFile() || !stat.size) return unavailable;
      if (file.endsWith('.js')) {
        const code = fs.readFileSync(source, 'utf8');
        if (!code.trim()) return unavailable;
        // Parse as CommonJS without executing another installation's code.
        compileFunction(code, ['exports', 'require', 'module', '__filename', '__dirname'], { filename: source });
      } else fs.accessSync(source, fs.constants.R_OK);
    }
    // Use this Setup's renderer on the installed data. Like Rules startup,
    // ignore an unreadable language setting, but require the active language file.
    let language;
    try { language = require('../../settings').settingValue('language', options); }
    catch { language = null; }
    require('../../rules-prompt').composeEmethPrompt({ host, pluginRoot: dir, language });
    return { installed: true, hooks: true };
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
    const { installed, hooks } = installation(host, found.pluginDir, normalized, discoveryOnly);
    // A session can establish host presence, never global registration.
    const session = host === 'antigravity' ? env.ANTIGRAVITY_AGENT === '1' || env.ANTIGRAVITY_CONVERSATION_ID
      : host === 'codex' ? env.CODEX_THREAD_ID || env.PLUGIN_ROOT : env.CLAUDECODE === '1' || env.CLAUDE_PLUGIN_ROOT;
    const detected = Boolean(active && session) || executable(env, implementation.command) || evidence.executable === true;
    const enabled = !discoveryOnly && Boolean(installed && implementation.enabled(ctx));
    const usable = Boolean(hooks && enabled && evidence.hooksTrusted !== false);
    const supported = detected && (discoveryOnly ? Boolean(installed) : usable);
    const version = found.version || evidence.version;
    ctx.discovery = {
      host, root: redact(root), detected, hostVersion: typeof version === 'string' && /^v?\d+\.\d+\.\d+$/.test(version) ? version : null,
      installed: Boolean(installed), ...(!discoveryOnly && { enabled, hooks: usable }),
      hooksTrusted: evidence.hooksTrusted === true && usable ? 'verified' : 'unconfirmed',
      supported, status: supported ? 'unchanged' : 'unsupported',
      reason: !detected ? 'host-not-found' : !installed ? 'emeth-not-found' : discoveryOnly ? 'inspect-required'
        : !usable ? 'emeth-hooks-unavailable' : 'static-only',
    };
    ctx.pluginDir = found.pluginDir;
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
    if (options.ids.includes('antigravity.paseo') && !options.ids.includes('antigravity.agent')) withOwnership(ctx);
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
  defineHost, current, ownership, ownershipConflict, approved, readJson, executable,
};
