'use strict';

const fs = require('node:fs');
const path = require('node:path');
const hostSettings = require('./hosts/settings');
const { withFileLock } = require('../file-lock');
const { SCHEMA_VERSION, HOSTS, ITEMS, hostKey, targetKey, setupPaths, redact } = require('./contracts');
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
        || !Array.isArray(entry.selectedIds)) throw new Error('Invalid Setup ownership');
    const policy = hostSettings[entry.host];
    policy.migrate?.(entry, state.conflicts);
    if (!entry.selectedIds.every(id => ITEMS[id]?.host === entry.host)
        || (entry.retained && (!policy.reserveRetained || entry.selectedIds.length ||
          typeof entry.retained.file !== 'string' || !/^[a-f0-9]{64}$/.test(entry.retained.hash)))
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

// Setup storage can outlive a host root. A retained path is still reserved
// for that root's profiles, even if the file has since been removed.
function claimedElsewhere(hosts, key, target) {
  const physical = targetKey(target);
  return Object.entries(hosts || {}).some(([otherKey, other]) => otherKey !== key &&
    (other.targets[physical] || (other.retained && targetKey({ file: other.retained.file, key: [] }) === physical)));
}

function ownedGuide(paths, host, record) {
  if (!HOSTS.includes(host) || !record || typeof record.name !== 'string' ||
      (record.name !== host + '.md' && !new RegExp('^' + host + '-emeth-[a-f0-9-]{36}\\.md$').test(record.name))) return null;
  const file = path.join(paths.recovery, record.name);
  try { return record.hash && fileHash(readText(file)) === record.hash ? file : null; }
  catch { return null; }
}

// A crash may occur on either side of the final guide replacement.
function journalGuide(paths, journal) {
  for (const record of [journal.guide, journal.settledGuide]) {
    const file = ownedGuide(paths, journal.host, record);
    if (file) return { name: record.name, hash: record.hash, file };
  }
}

// Keep the existing journal in place. If it belongs to another host, use
// a separate slot under the same global lock, including on subsequent retries.
function transactionPaths(paths, host) {
  const alternate = path.join(paths.dir, 'journal-' + host + '.json');
  const journal = fs.existsSync(alternate) ? alternate : paths.journal;
  if (!fs.existsSync(journal)) return paths;
  let data;
  try { data = JSON.parse(readText(journal)); } catch { /* never expose malformed recovery data */ }
  const interruptedHost = HOSTS.includes(data?.host) ? data.host : null;
  if (journal === paths.journal && data?.schemaVersion === SCHEMA_VERSION && interruptedHost && interruptedHost !== host) {
    return { ...paths, journal: alternate, scoped: true };
  }
  const pending = { status: 'recovery-needed', reason: 'pending-journal', interruptedHost };
  if (interruptedHost === host) {
    const guide = journalGuide(paths, data);
    if (guide) pending.recoveryGuide = redact(guide.file);
    if (Array.isArray(data.ids)) pending.ids = data.ids.filter(id => typeof id === 'string' && ITEMS[id]?.host === host);
  }
  return { ...paths, journal, pending, scoped: journal === alternate };
}

function writeJson(file, value, expected = fileHash(readText(file)), transactionId) {
  atomicWrite(file, JSON.stringify(value, null, 2) + '\n', JSON.parse, expected, transactionId);
}

function commitState(paths, state, expected, { host, transactionId }) {
  // A second host cannot replace the commit marker for an outstanding journal.
  if (paths.scoped) (state.hostTransactions ??= {})[host] = transactionId;
  else state.transactionId = transactionId;
  writeJson(paths.state, state, expected, transactionId);
  fs.unlinkSync(paths.journal);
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

module.exports = { readState, claimedElsewhere, ownedGuide, journalGuide, transactionPaths, writeJson, commitState, withSetupLock };
