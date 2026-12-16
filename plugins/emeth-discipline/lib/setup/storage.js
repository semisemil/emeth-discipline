'use strict';

const fs = require('node:fs');
const { withFileLock } = require('../file-lock');
const { SCHEMA_VERSION, HOSTS, ITEMS, hostKey, targetKey, setupPaths } = require('./contracts');
const { readText, atomicWrite, fileHash } = require('./patch');

function readState(options = {}) {
  const text = readText(setupPaths(options).state);
  if (text === null) return { schemaVersion: SCHEMA_VERSION, hosts: {}, conflicts: {} };
  let state;
  try { state = JSON.parse(text); }
  catch { throw new Error('Invalid Setup state'); }
  if (state.schemaVersion !== SCHEMA_VERSION) return state;
  if (![state.hosts, state.conflicts].every(v => v && typeof v === 'object' && !Array.isArray(v))) {
    throw new Error('Invalid Setup state');
  }
  for (const [key, entry] of Object.entries(state.hosts)) {
    if (!HOSTS.includes(entry.host) || key !== hostKey(entry.host, entry.root)
        || !Array.isArray(entry.selectedIds) || !entry.selectedIds.every(id => ITEMS[id]?.host === entry.host)
        || !entry.targets || !Object.entries(entry.targets).every(([target, record]) =>
          targetKey(record) === target && record.ids.length && record.ids.every(id => entry.selectedIds.includes(id))
          && typeof record.originallyExisted === 'boolean'
          && (!record.originallyExisted || Object.hasOwn(record, 'originalValue'))
          && typeof record.lastAppliedHash === 'string')
        || entry.selectedIds.some(id => !Object.values(entry.targets).some(record => record.ids.includes(id)))) {
      throw new Error('Invalid Setup ownership');
    }
  }
  return state;
}

function pendingJournal(paths) {
  const text = readText(paths.journal);
  if (text === null) return null;
  let host;
  try { host = JSON.parse(text).host; } catch { /* do not expose malformed recovery data */ }
  return { status: 'recovery-needed', reason: 'pending-journal', interruptedHost: HOSTS.includes(host) ? host : null };
}

function writeJson(file, value, expected = fileHash(readText(file))) {
  atomicWrite(file, JSON.stringify(value, null, 2) + '\n', JSON.parse, expected);
}

function withSetupLock(action, options = {}) {
  const paths = setupPaths(options);
  fs.mkdirSync(paths.dir, { recursive: true, mode: 0o700 });
  try {
    return withFileLock(paths.lock, () => action(paths), {
      code: 'SETUP_BUSY', message: 'Setup is busy',
      timeoutMs: options.nonBlocking || options.refresh ? 0 : options.timeoutMs,
    });
  } catch (error) {
    if (error.code !== 'SETUP_BUSY') throw error;
    return { status: 'unchanged', deferred: true };
  }
}

module.exports = { readState, pendingJournal, writeJson, withSetupLock };
