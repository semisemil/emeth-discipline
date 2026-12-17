'use strict';

const os = require('node:os');
const path = require('node:path');

function codexOrClaude(env) {
  // Codex also supplies CLAUDE_PLUGIN_* compatibility variables.
  if (env.PLUGIN_DATA || env.PLUGIN_ROOT) return 'codex';
  if (env.CLAUDE_PLUGIN_DATA || env.CLAUDE_PLUGIN_ROOT) return 'claude';
  const codexSession = Boolean(env.CODEX_THREAD_ID);
  const claudeSession = env.CLAUDECODE === '1';
  if (codexSession !== claudeSession) return codexSession ? 'codex' : 'claude';
  return null;
}

// run.js is a one-event process. Bind its identity once for both Rules and
// Setup. A null binding means no unambiguous host may refresh.
let directHookHost;
function bindDirectHook() {
  directHookHost = codexOrClaude(process.env);
}

function activeHost(env = process.env, allowDirectory = false) {
  if (env === process.env && directHookHost !== undefined) return directHookHost;
  if (env.ANTIGRAVITY_AGENT === '1' || env.ANTIGRAVITY_CONVERSATION_ID ||
      (allowDirectory && env.ANTIGRAVITY_APP_DATA_DIR)) return 'antigravity';
  return codexOrClaude(env);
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
