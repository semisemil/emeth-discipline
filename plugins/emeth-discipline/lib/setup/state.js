'use strict';

const fs = require('node:fs');
const crypto = require('node:crypto');
const {
  SCHEMA_VERSION, HOSTS, ITEMS, targetsFor, setupPaths, hostRoot, hostKey, conflictKey, normalizePath, pluginVersion, compareVersions,
} = require('./contracts');
const { buildPlan } = require('./plan');
const { readText, fileHash } = require('./patch');
const { readState, transactionPaths, writeJson, withSetupLock } = require('./storage');
const { recoverLocked, prepareGuide, transactionTemps, journalEntries, applyEntry } = require('./recovery');

function commit(paths, state, stateHash, prepared, options) {
  const { result, key, entry, operations } = prepared;
  const { host, root } = entry;
  const next = structuredClone(state);
  if (entry.selectedIds.length) next.hosts[key] = entry;
  else delete next.hosts[key];
  for (const id of prepared.touched) delete next.conflicts[conflictKey(host, root, id)];
  if (!operations.length && JSON.stringify(state) === JSON.stringify(next)) return result;

  const entries = journalEntries(operations);
  const transactionId = crypto.randomUUID();
  if (stateHash !== fileHash(readText(paths.state))) return { status: 'conflict', host, reason: 'replan' };
  // Commit markers belong to journal slots. A second host must not replace
  // the marker for an outstanding journal, including one from an older install.
  if (paths.scoped) (next.hostTransactions ??= {})[host] = transactionId;
  else next.transactionId = transactionId;
  const journal = { schemaVersion: SCHEMA_VERSION, transactionId, host, root, entries,
    ids: prepared.touched, paseoRoots: entry.paseoRoots, temps: transactionTemps(paths, entries, transactionId) };
  const guide = prepareGuide(paths, state, journal, next);
  journal.guide = guide.record;
  if (guide.record.hash !== guide.settled.hash) journal.settledGuide = guide.settled;
  (next.guides ??= {})[host] = guide.settled;
  const retained = [];
  const completed = { ...result, status: 'applied-pending-session', recoveryGuide: guide.file, retained };
  try {
    writeJson(paths.journal, journal, null, transactionId);
    // Cover both sides of every pending change before replacing references.
    guide.write();
    for (const [i, entry] of entries.entries()) {
      const result = applyEntry(entry, operations[i].value, journal, options);
      if (result?.retained) retained.push(result.retained);
      if (result?.notice) completed.notice = result.notice;
    }
    guide.settle();
    writeJson(paths.state, next, stateHash, transactionId);
    fs.unlinkSync(paths.journal);
    return completed;
  } catch {
    if (!fs.existsSync(paths.journal)) return { status: 'conflict', host, reason: 'check-write-access' };
    const recovery = recoverLocked(paths, options);
    return recovery.status === 'unchanged' ? completed : recovery;
  }
}

function transact(request, options, restoring) {
  const host = request?.host;
  if (!HOSTS.includes(host)) return { status: 'unsupported', reason: 'unknown-host' };
  let journal;
  try {
    const paths = setupPaths(options);
    const key = hostKey(host, hostRoot(host, options));
    const initial = readState(options);
    if (initial.schemaVersion !== SCHEMA_VERSION) return { status: 'unsupported', host, reason: 'state-schema' };
    if (options.refresh && !initial.hosts[key]) return { status: 'unchanged', host };
    if (restoring && Object.keys(request).some(k => !['host', 'select', 'release', 'expect'].includes(k))) {
      return { status: 'unsupported', host, reason: 'invalid-restore' };
    }
    // A cancelled or stale first-use request must not even create Setup storage.
    // Rebuild under lock before committing a valid first-use plan.
    if (!fs.existsSync(paths.dir)) {
      if (restoring) return { status: 'unchanged', host };
      const { result } = buildPlan(request, options, initial);
      if (!result.planDigest) return result;
      if (request.expect !== result.planDigest) return { ...result, status: 'conflict', reason: 'replan' };
    }
    return withSetupLock(storage => {
      const paths = transactionPaths(storage, host);
      journal = paths.journal;
      const stateHash = fileHash(readText(paths.state));
      const state = readState(options);
      if (state.schemaVersion !== SCHEMA_VERSION) return { status: 'unsupported', host, reason: 'state-schema' };
      const { pending } = paths;
      if (pending) {
        if (options.refresh || pending.interruptedHost !== host) return { host, ...pending };
        const recovered = recoverLocked(paths, options, restoring ? request : undefined);
        if (recovered.status !== 'unchanged') {
          if (!recovered.released) return recovered;
          if (!state.hosts[key]) return { status: 'applied-pending-session', host, selectedIds: [], notice: recovered.notice };
        }
      }
      if (restoring) {
        const deselect = request.select === undefined ? state.hosts[key]?.selectedIds ?? [] : request.select;
        request = { host, deselect, release: request.release === true ? deselect : request.release, expect: request.expect };
      }
      const prepared = buildPlan(request, options, state);
      const { result } = prepared;
      if (!result.planDigest) return result;
      const checkApproval = (!restoring && !options.refresh) || request.expect !== undefined;
      if (checkApproval && request.expect !== result.planDigest) {
        return { ...result, status: 'conflict', reason: 'replan' };
      }
      prepared.touched = [...(request.select || []), ...(request.deselect || [])];
      return commit(paths, state, stateHash, prepared, options);
    }, options);
  } catch {
    const pending = journal && fs.existsSync(journal);
    return { status: pending ? 'recovery-needed' : 'conflict', host, reason: 'check-setup-storage' };
  }
}

// The untrusted request contains IDs and the approved digest, never paths,
// patches, content, or executable commands. Options come from the host driver.
function applyPlan(request, options = {}) {
  return transact(request, options, false);
}

function restoreSelections(request, options = {}) {
  return transact(request, options, true);
}

// Call after an actual ownership check, not just on version changes. The first
// claimant gets notify:true; a deferred startup must retry on the next session.
function updateConflict({ host, id, active }, options = {}) {
  if (!Object.hasOwn(ITEMS, id) || ITEMS[id].host !== host || typeof active !== 'boolean') {
    return { status: 'unsupported', notify: false };
  }
  if (!fs.existsSync(setupPaths(options).state)) return { status: 'unchanged', notify: false };
  return withSetupLock(paths => {
    const state = readState(options);
    if (state.schemaVersion !== SCHEMA_VERSION) return { status: 'unsupported', notify: false };
    if (transactionPaths(paths, host).pending) return { status: 'recovery-needed', notify: false };
    const root = normalizePath(hostRoot(host, options));
    const entry = state.hosts[hostKey(host, root)];
    const key = conflictKey(host, root, id);
    if (!entry?.selectedIds.includes(id) || Boolean(state.conflicts[key]) === active
        || compareVersions(options.pluginVersion || pluginVersion, entry.lastPluginVersion) < 0) {
      return { status: 'unchanged', notify: false };
    }
    if (options.refresh) {
      // An explicit restore or a concurrent startup may have resolved the
      // edit between the initial read and the notification claim.
      const { ownershipConflict } = require('./hosts');
      const targets = targetsFor(host, options)[ITEMS[id].group];
      if (ownershipConflict(entry, targets) !== active) {
        return { status: 'unchanged', notify: false };
      }
    }
    if (active) state.conflicts[key] = { host, root, id };
    else delete state.conflicts[key];
    writeJson(paths.state, state);
    return { status: active ? 'conflict' : 'unchanged', notify: active };
  }, options);
}

module.exports = { readState, withSetupLock, applyPlan, restoreSelections, updateConflict };
