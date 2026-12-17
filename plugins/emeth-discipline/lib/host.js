'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function sessionHost(env) {
  const codexSession = Boolean(env.CODEX_THREAD_ID);
  const claudeSession = env.CLAUDECODE === '1';
  if (codexSession !== claudeSession) return codexSession ? 'codex' : 'claude';
  return null;
}

// run.js is a one-event process. Bind its identity once for both Rules and
// Setup. A null binding means no unambiguous host may refresh.
let directHookHost;
function bindDirectHook(args) {
  if (args.length) {
    directHookHost = args.length === 2 && args[0] === '--host' && ['codex', 'claude'].includes(args[1]) ? args[1] : null;
    return;
  }
  // Older direct invocations may inherit a parent host's variables. Only a
  // root identifying this running copy counts; data directories never do.
  const env = process.env;
  const plugin = path.resolve(__dirname, '..');
  function matches(root) {
    if (!root || !path.isAbsolute(root)) return false;
    try { return !path.relative(plugin, fs.realpathSync.native(root)); }
    catch { return false; }
  }
  const codex = matches(env.PLUGIN_ROOT);
  const claude = matches(env.CLAUDE_PLUGIN_ROOT);
  if (codex !== claude) directHookHost = codex ? 'codex' : 'claude';
  else if (codex || !(env.PLUGIN_ROOT || env.CLAUDE_PLUGIN_ROOT)) {
    directHookHost = sessionHost(env);
  } else directHookHost = null;
}

function activeHost(env = process.env, allowDirectory = false) {
  if (env === process.env && directHookHost !== undefined) return directHookHost;
  if (env.ANTIGRAVITY_AGENT === '1' || env.ANTIGRAVITY_CONVERSATION_ID ||
      (allowDirectory && env.ANTIGRAVITY_APP_DATA_DIR)) return 'antigravity';
  const codex = Boolean(env.PLUGIN_DATA || env.PLUGIN_ROOT);
  const claude = Boolean(env.CLAUDE_PLUGIN_DATA || env.CLAUDE_PLUGIN_ROOT);
  if (codex !== claude) return codex ? 'codex' : 'claude';
  // Codex exports Claude compatibility variables too. A descriptive name may
  // fall back to Codex, but a mixed environment cannot authorize maintenance.
  return sessionHost(env) ?? (allowDirectory && codex ? 'codex' : null);
}

function name(env = process.env, { fallback = 'codex' } = {}) {
  // Standalone callers may infer a workspace from a directory. Setup needs an active session.
  return activeHost(env, true) ?? fallback;
}

function dataDir(options = {}) {
  const env = options.env || process.env;
  const host = name(env);
  const directory = host === 'antigravity'
    ? env.PLUGIN_DATA || (env.ANTIGRAVITY_APP_DATA_DIR && path.join(env.ANTIGRAVITY_APP_DATA_DIR, 'emeth-plugin-state'))
    : host === 'codex' ? env.PLUGIN_DATA : env.CLAUDE_PLUGIN_DATA;
  if (directory) return directory;
  if (!options.temporaryFallback) return null;
  return path.join(os.tmpdir(), host === 'codex' ? 'emeth-plugin-state' : `emeth-${host}-plugin-state`);
}

function logDir(options = {}) {
  const env = options.env || process.env;
  const homeDir = options.homeDir || os.homedir();
  if (name(env) === 'codex') return path.join(homeDir, '.codex', 'log');
  const data = dataDir({ env });
  if (name(env) === 'antigravity') {
    return data ? path.join(data, 'log') : path.join(env.ANTIGRAVITY_APP_DATA_DIR || path.join(homeDir, '.gemini', 'antigravity-cli'), 'log');
  }
  return data ? path.join(data, 'log') : path.join(env.CLAUDE_CONFIG_DIR || path.join(homeDir, '.claude'), 'log');
}

function commandQuoter(platform = process.platform) {
  return platform === 'win32' ? value => "'" + value.replaceAll("'", "''") + "'"
    : value => "'" + value.replaceAll("'", "'\"'\"'") + "'";
}

function displayPath(value) {
  return /^[A-Za-z]:\\/.test(value) ? value.replaceAll('\\','/') : value;
}

module.exports = { name, activeHost, bindDirectHook, dataDir, logDir, commandQuoter, displayPath };
