'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { getDashboardConfigDir } = require('../../dashboard/registry');

const SCHEMA_VERSION = 1;
const RESULT_STATES = Object.freeze([
  'unchanged', 'applied-pending-session', 'verified', 'unsupported',
  'conflict', 'rolled-back', 'recovery-needed',
]);
const HOSTS = Object.freeze(['codex', 'claude', 'antigravity']);
const ITEMS = Object.freeze({
  'codex.prompt': { host: 'codex', group: 'prompt' },
  'claude.agent': { host: 'claude', group: 'agent' },
  'claude.no-glob': { host: 'claude', group: 'agent', requires: 'claude.agent' },
  'claude.no-grep': { host: 'claude', group: 'agent', requires: 'claude.agent' },
  'claude.skill.simplify': { host: 'claude', group: 'simplify' },
  'claude.skill.dataviz': { host: 'claude', group: 'dataviz' },
  'antigravity.agent': { host: 'antigravity', group: 'definition' },
  'antigravity.paseo': { host: 'antigravity', group: 'provider', requires: 'antigravity.agent' },
});

const PASEO_PROVIDER = Object.freeze({
  extends: 'acp', label: 'Antigravity \u00b7 Emeth (실험)', command: Object.freeze(['agy', 'acp', '--agent', 'emeth']),
});

const pluginVersion = require('../../.codex-plugin/plugin.json').version;
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');
const normalizePath = file => process.platform === 'win32' ? path.resolve(file).toLowerCase() : path.resolve(file);
const hostKey = (host, root) => JSON.stringify([host, normalizePath(root)]);
const targetKey = ({ file, key }) => JSON.stringify([normalizePath(file), ...key]);
const conflictKey = (host, root, id) => JSON.stringify([host, normalizePath(root), id]);

function homeDir(options, env) {
  return options.homedir || ((options.platform || process.platform) === 'win32'
    ? env.USERPROFILE || env.HOME : env.HOME || env.USERPROFILE) || os.homedir();
}

// Resolve aliases even before the host has created its final directory.
function physicalRoot(file) {
  try { return fs.realpathSync.native(file); }
  catch (error) {
    const parent = path.dirname(file);
    if (error.code !== 'ENOENT' || parent === file) throw error;
    return path.join(physicalRoot(parent), path.basename(file));
  }
}

function stablePath(file) {
  if (!path.isAbsolute(file)) throw new Error('Setup requires absolute roots');
  const absolute = physicalRoot(path.resolve(file));
  const plugin = normalizePath(path.resolve(__dirname, '../..'));
  if ((normalizePath(absolute) + path.sep).startsWith(plugin + path.sep)
      || /[\\/]plugins[\\/]cache(?:[\\/]|$)/i.test(absolute)) {
    throw new Error('Setup cannot use plugin storage');
  }
  return absolute;
}

function setupPaths(options = {}) {
  const env = options.env || process.env;
  const homedir = homeDir(options, env);
  const dir = stablePath(env.EMETH_SETUP_DIR || path.join(
    path.dirname(getDashboardConfigDir({ ...options, env, homedir })), 'setup'));
  return {
    dir, state: path.join(dir, 'state.json'), journal: path.join(dir, 'journal.json'),
    lock: path.join(dir, 'setup.lock'), managed: path.join(dir, 'managed'), recovery: path.join(dir, 'recovery'),
  };
}

function hostRoot(host, options = {}) {
  const env = options.env || process.env;
  const home = homeDir(options, env);
  switch (host) {
    case 'codex': return stablePath(env.CODEX_HOME || path.join(home, '.codex'));
    case 'claude': return stablePath(env.CLAUDE_CONFIG_DIR || path.join(home, '.claude'));
    case 'antigravity': return stablePath(env.ANTIGRAVITY_CONFIG_DIR || env.GEMINI_CONFIG_DIR || path.join(env.GEMINI_CLI_HOME || home, '.gemini', 'config'));
    default: throw new Error('Unsupported Setup host');
  }
}

function paseoRoots(options = {}, previous = []) {
  const env = options.env || process.env;
  const fallback = path.join(homeDir(options, env), '.paseo');
  const roots = new Map();
  for (const directory of new Set([env.PASEO_CONFIG_DIR, env.PASEO_DIR, fallback].filter(Boolean))) {
    const root = stablePath(directory);
    roots.set(normalizePath(root), { root, present: fs.existsSync(root) });
  }
  for (const { root, present } of previous) {
    if (!path.isAbsolute(root) || typeof present !== 'boolean') throw new Error('Invalid Paseo root');
    const key = normalizePath(root);
    if (present || !roots.has(key)) roots.set(key, { root, present });
  }
  return [...roots.values()];
}

// Only this catalog determines physical paths and keys. Neither a CLI argument
// nor an adapter proposal is an executable patch or a user-supplied destination.
function targetsFor(host, options = {}) {
  const root = hostRoot(host, options);
  const paths = setupPaths(options);
  const managed = file => ({ kind: 'managed', file, key: [] });
  const json = (file, ...key) => ({ kind: 'json', file, key });
  if (host === 'codex') {
    return { prompt: [
      managed(path.join(paths.managed, 'codex.md')),
      { kind: 'toml', file: path.join(root, 'config.toml'), key: ['model_instructions_file'] },
    ] };
  }
  if (host === 'claude') {
    const file = path.join(root, 'settings.json');
    return {
      agent: [json(file, 'agent')],
      simplify: [json(file, 'skillOverrides', 'simplify')],
      dataviz: [json(file, 'skillOverrides', 'dataviz')],
    };
  }
  const [paseo] = paseoRoots(options);
  return {
    definition: [managed(path.join(root, 'agents', 'emeth.md'))],
    provider: [json(path.join(paseo.root, 'config.json'), 'agents', 'providers', 'emeth-agy')],
  };
}

function compareVersions(a, b) {
  const parts = version => {
    const match = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([\w.-]+))?(?:\+[\w.-]+)?$/.exec(version);
    if (!match || match[4]?.split('.').some(part => !/^[a-zA-Z0-9-]+$/.test(part) || /^0\d+$/.test(part))) {
      throw new Error('Unrecognized plugin version');
    }
    return [...match.slice(1, 4), ...(match[4]?.split('.') || [])];
  };
  const left = parts(a);
  const right = parts(b);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const x = left[i], y = right[i];
    if (x === y) continue;
    if (x === undefined) return i === 3 ? 1 : -1;
    if (y === undefined) return i === 3 ? -1 : 1;
    const numericX = /^\d+$/.test(x), numericY = /^\d+$/.test(y);
    if (numericX !== numericY) return numericX ? -1 : 1;
    if (numericX && x.length !== y.length) return x.length > y.length ? 1 : -1;
    return x > y ? 1 : -1;
  }
  return 0;
}

// Never serialize caught errors, parsed config objects or unknown provider values.
function redact(value) {
  if (value == null || typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value !== 'string' || value.length > 512 || /[\r\n{}]|Bearer\s|(?:secret|password|token|api[-_]?key)\s*[:=]|sk-[\w-]{8}|:\/\/[^/]*@/i.test(value)) {
    return '[redacted]';
  }
  return value;
}

// Host adapters expose inspect(context) for static diagnosis and synchronous
// propose({ host, root, env, paths, selectedIds, ids }) for re-observation.
// propose returns {hostVersion, runtimeDigest, items:[{id, supported, content?, value?}]}.
// ids includes all retained owners of touched physical keys. Only managed
// items supply content. Claude agent profiles supply one value on claude.agent.
function observation({ id, host, source, current, supported, evidence, impact, reversible, reason }) {
  if (!Object.hasOwn(ITEMS, id) || ITEMS[id].host !== host ||
      !['measured', 'listed', 'unconfirmed'].includes(evidence)) throw new Error('Invalid Setup observation');
  return { id, host, source: redact(source), current: redact(current), supported: supported === true,
    evidence, impact: redact(impact), reversible: reversible === true, reason: redact(reason) };
}

module.exports = {
  SCHEMA_VERSION, RESULT_STATES, HOSTS, ITEMS, PASEO_PROVIDER, pluginVersion, sha256, normalizePath,
  hostKey, targetKey, conflictKey, physicalRoot, setupPaths, hostRoot, paseoRoots, targetsFor, compareVersions, redact, observation,
};
