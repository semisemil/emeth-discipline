'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { HOSTS, ITEMS, SCHEMA_VERSION, hostKey, hostRoot, setupPaths, targetsFor, redact } = require('./contracts');
const { getHostAdapter, ownershipConflict } = require('./hosts');
const { readState, pendingJournal } = require('./storage');
const { name } = require('../host');

function discover({ hosts = HOSTS, ...options } = {}) {
  return [...new Set(hosts)].map(host => getHostAdapter(host).discover(options));
}

function inspect({ host, ...options }) {
  const facts = getHostAdapter(host).inspect(options);
  const active = name(options.env || process.env, { fallback: null });
  return { ...facts, client: active === host ? 'current-host' : 'unconfirmed' };
}

function status({ host, ...options }) {
  const paths = setupPaths(options);
  const state = readState(options);
  if (state.schemaVersion !== SCHEMA_VERSION) return { host, status: 'unsupported', reason: 'state-schema' };
  const root = hostRoot(host, options);
  const entry = state.hosts[hostKey(host, root)];
  const selectedIds = entry?.selectedIds || [];
  const targets = entry && targetsFor(host, options);
  // The persisted claims deduplicate notices. Status reports the files as they are now.
  const conflicts = selectedIds.filter(id => ownershipConflict(entry, targets[ITEMS[id].group]));
  const result = getHostAdapter(host).verify(options);
  const guide = path.join(paths.recovery, host + '.md');
  const summary = { ...result, host, selectedIds, conflicts,
    maintenance: !selectedIds.length ? 'not-selected' : result.hooksTrusted === 'verified' ? 'verified' : 'unconfirmed',
    recoveryGuide: fs.existsSync(guide) ? redact(guide) : null };
  if (conflicts.length) Object.assign(summary, { status: 'conflict', ids: conflicts, reason: 'owned-setting-conflict' });
  return { ...summary, ...pendingJournal(paths) };
}

module.exports = { discover, inspect, status };
