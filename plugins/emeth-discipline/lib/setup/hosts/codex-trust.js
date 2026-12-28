'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { compareVersions, sha256 } = require('../contracts');
const { readText } = require('../patch');
const { visitTomlValues } = require('./codex-config');

const pluginId = 'emeth-discipline@emeth-discipline';
const startup = pluginId + ':hooks/codex-hooks.json:session_start:';

// Codex prefers local, then the greatest valid cache version. Never use a
// different copy's approval to authorize the Setup currently being run.
function activeCopy(dir) {
  const current = path.basename(dir);
  return fs.readdirSync(path.dirname(dir), { withFileTypes: true }).every(entry => {
    const { name } = entry;
    if (!entry.isDirectory() || name === current || !/^[a-zA-Z0-9._+-]+$/.test(name)) return true;
    if (name === 'local') return false;
    try { return compareVersions(name, current) < 0; }
    catch { return name < current; }
  });
}

function addBytes(hash, bytes) {
  const size = Buffer.alloc(8);
  size.writeBigUInt64LE(BigInt(bytes.length));
  hash.update(size).update(bytes);
}

// Older approvals can have a separate bundle receipt. Only Codex may create it.
function legacyApproval(root) {
  const identity = createHash('sha256');
  addBytes(identity, Buffer.from(path.join(root, 'config.toml')));
  addBytes(identity, Buffer.from(pluginId));
  return readText(path.join(root, '.hook-trust', identity.digest('hex')));
}

// Read-only interoperability with codex-rs/hooks/src/engine/plugin_fingerprint.rs.
// Include directories, relative path bytes and file lengths, not just Rules.
function bundleHash(dir) {
  const hash = createHash('sha256').update('codex-plugin-bundle-v1');
  function visit(relative) {
    const file = path.join(dir, relative);
    const stat = fs.lstatSync(file);
    addBytes(hash, Buffer.from(relative));
    if (stat.isDirectory()) {
      hash.update('directory');
      for (const name of fs.readdirSync(file).sort()) {
        if (name === '__pycache__' || name === '.venv' || name.endsWith('.pyc') || name.endsWith('.egg-info')) continue;
        visit(path.join(relative, name));
      }
    } else {
      if (!stat.isFile()) throw new Error('Unsupported plugin entry');
      const bytes = fs.readFileSync(file);
      if (bytes.length !== stat.size) throw new Error('Plugin changed during inspection');
      hash.update('file');
      addBytes(hash, bytes);
    }
  }
  visit('');
  return 'sha256:' + hash.digest('hex');
}

// Codex 0.180 hashes one normalized handler at a time with sorted JSON keys.
// The approved synchronous SessionStart command is independent of its index.
function declarationHash({ hook, matcher, windows }) {
  const command = windows ? hook.commandWindows ?? hook.command : hook.command;
  const handler = { async: false, command, statusMessage: hook.statusMessage, timeout: Math.max(1, hook.timeout ?? 600), type: 'command' };
  return 'sha256:' + sha256(JSON.stringify({ event_name: 'session_start', hooks: [handler], matcher }));
}

function registration({ root, pluginDir }, handlers = []) {
  const switches = new Map();
  visitTomlValues(readText(path.join(root, 'config.toml')), (key, value) => {
    if (typeof value === 'boolean' || (key[0] === 'hooks' && key[2]?.startsWith(startup))) {
      switches.set(JSON.stringify(key), value);
    }
  });
  const flag = (...key) => switches.get(JSON.stringify(key));
  const setting = (handler, key) => flag('hooks', 'state', startup + handler.index, key);
  const active = handlers.filter(h => setting(h, 'enabled') !== false);
  if (flag('plugins', pluginId, 'enabled') !== true || flag('features', 'plugins') === false ||
      flag('features', 'hooks') === false || flag('features', 'codex_hooks') === false || !active.length) {
    return { enabled: false };
  }
  if (!activeCopy(pluginDir)) return { enabled: true, reason: 'codex-installation-changed' };
  let current;
  let trust = 'untrusted';
  for (const handler of active) {
    const approved = setting(handler, 'trusted_hash');
    if (!approved) continue;
    if (approved !== declarationHash(handler)) {
      trust = 'modified';
      continue;
    }
    const contents = setting(handler, 'trusted_content_hash') ?? legacyApproval(root);
    if (!contents) {
      trust = 'unconfirmed';
      continue;
    }
    current ??= bundleHash(pluginDir);
    if (contents === current) return { enabled: true, trust: 'recorded' };
    trust = 'modified';
  }
  return { enabled: true, trust, reason: trust === 'modified' ? 'codex-hook-trust-changed' : 'codex-hook-trust-required' };
}

module.exports = { registration };
