'use strict';

const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const {
  SCHEMA_VERSION, HOSTS, ITEMS, PASEO_PROVIDER, targetsFor, targetKey, hostKey, hostRoot, normalizePath, physicalRoot, setupPaths, redact,
} = require('./contracts');
const { readText, patchKey, visitTomlValues, fileHash, temporaryPath, atomicWrite, assertHash } = require('./patch');
const { readState, ownedGuide, transactionPaths, withSetupLock, writeJson } = require('./storage');
const { observe } = require('./plan');

function guideContent(host, state, interrupted = []) {
  const targets = Object.values(state.hosts).filter(h => h.host === host).flatMap(h => Object.values(h.targets));
  for (const { kind, file, key, before, after, postHash } of interrupted) {
    targets.push({ kind, file, key, originallyExisted: before.exists, originalValue: before.value,
      lastAppliedValue: after.value, lastAppliedHash: redact(postHash) });
  }
  const lines = [
    '# Emeth - ' + host + ' manual recovery', '',
    'While installed, use setup restore. After removal, close the host and edit only the listed keys.',
    'Keep later user edits: if the current value differs from the installed value, do not overwrite it.',
    'Remove configuration references first. Keep unrelated settings and credentials intact.',
    'Values below use JSON quoting.',
    ...(host === 'codex' ? ['For TOML, edit only the top-level key, not a profile or table.'] : []),
    ...(host === 'antigravity' ? ['For a provider, check the complete object, not just its command. Keep the default provider.'] : []), '',
  ];
  for (const target of targets.filter(t => t.kind !== 'managed')) {
    const previous = target.originallyExisted
      ? 'Restore the previous value ' + JSON.stringify(redact(target.originalValue))
      : 'Delete this newly added key';
    const installed = isDeepStrictEqual(target.lastAppliedValue, PASEO_PROVIDER)
      ? 'Emeth provider. Expected object: ' + JSON.stringify(PASEO_PROVIDER)
      : JSON.stringify(redact(target.lastAppliedValue));
    lines.push('- ' + redact(target.file) + ' → ' + target.key.join('.') + ': ' + previous + '. Installed: ' + installed + '.');
  }
  lines.push('', 'Only after all references are removed, delete the following files if unchanged (compare SHA-256).');
  for (const target of targets.filter(t => t.kind === 'managed')) {
    lines.push('- ' + redact(target.file) + ' — ' + target.lastAppliedHash);
  }
  lines.push('', 'Restart ' + host + ' and verify the settings in a new session.', '');
  return lines.join('\n');
}

function prepareGuide(paths, host, state, transactionId, interrupted) {
  const previous = state.guides?.[host];
  const owned = ownedGuide(paths, host, previous);
  let file = owned || path.join(paths.recovery, host + '.md');
  if (!owned && fs.existsSync(file)) file = path.join(paths.recovery, host + '-emeth-' + randomUUID() + '.md');
  const expected = owned ? previous.hash : null;
  const text = guideContent(host, state, interrupted);
  const record = { name: path.basename(file), hash: fileHash(text) };
  return {
    record, file: redact(file),
    write() {
      if (record.hash === expected) assertHash(file, expected);
      else atomicWrite(file, text, () => {}, expected, transactionId);
    },
  };
}

// Writes in one transaction are sequential, so one exclusive temp per directory
// covers the forward operation and its inverse, including a crash during rollback.
function transactionTemps(paths, entries, transactionId) {
  const dirs = new Set([paths.dir, paths.recovery, ...entries.map(entry => path.dirname(entry.file))]);
  return [...dirs].map(dir => temporaryPath(dir, transactionId));
}

// A restored original setting, a profile, or a user-created Paseo provider
// can still reference an owned file. Ambiguity is not permission to delete.
function referenced(target, host, options) {
  const catalog = targetsFor(host, options);
  if (host === 'codex') {
    const config = catalog.prompt[1];
    const managed = normalizePath(physicalRoot(target.file));
    let retained = false;
    visitTomlValues(readText(config.file), (key, value) => {
      if (retained || key.at(-1) !== config.key[0] || typeof value !== 'string') return;
      if (key.length !== 1 && !(key.length === 3 && key[0] === 'profiles')) return;
      const resolved = path.resolve(path.dirname(config.file), value);
      retained = normalizePath(physicalRoot(resolved)) === managed;
    });
    return retained;
  }
  return require('./hosts/paseo').referencesAgent(catalog.provider[0]);
}

function matches(current, wanted) {
  return current.exists === wanted.exists && isDeepStrictEqual(current.value, wanted.value);
}

// Files can contain multiple owned keys. Compute each entry against the result
// of preceding operations, but never put an entire settings file in the journal.
function journalEntries(operations) {
  const files = new Map();
  const entries = [];
  for (const { kind, file, key, before, after, originalHash, pruneFrom, value } of operations) {
    if (!files.has(file)) {
      const text = readText(file);
      if (fileHash(text) !== originalHash) throw new Error('Replan required');
      files.set(file, text);
    }
    const text = files.get(file);
    const next = kind === 'managed' ? value ?? null : patchKey(text, kind, key, value, pruneFrom);
    entries.push({ kind, file, key, before, after, pruneFrom, preHash: fileHash(text), postHash: fileHash(next),
      beforeContent: kind === 'managed' ? text : undefined });
    files.set(file, next);
  }
  return entries;
}

function applyEntry(entry, value, { host, transactionId }, options, inverse = false) {
  const { file, kind, key, before, after } = entry;
  const text = readText(file);
  const expected = inverse ? after : before;
  const desired = inverse ? before : after;
  const actual = observe(entry, text);
  if (inverse) {
    if (matches(actual, desired)) return;
    if (!matches(actual, expected)) return 'edited';
  } else if (!matches(actual, expected) || fileHash(text) !== entry.preHash) {
    throw new Error('Setup target changed');
  }
  if (inverse && kind !== 'managed' && entry.preHash === null && fileHash(text) === entry.postHash) {
    assertHash(file, entry.postHash);
    fs.unlinkSync(file);
    return;
  }
  if (kind === 'managed' && !desired.exists) {
    if (referenced(entry, host, options)) return 'retained';
    assertHash(file, expected.value);
    fs.unlinkSync(file);
    return;
  }
  const next = kind === 'managed' ? value : patchKey(text, kind, key, value, inverse ? before.missingAt : entry.pruneFrom);
  if (!inverse && fileHash(next) !== entry.postHash) throw new Error('Setup patch changed');
  atomicWrite(file, next, candidate => {
    if (!matches(observe(entry, candidate), desired)) throw new Error('Setup verification failed');
  }, fileHash(text), transactionId);
}

function recoverLocked(paths, options, restore = {}) {
  const state = readState(options);
  if (state.schemaVersion !== SCHEMA_VERSION) return { status: 'unsupported', reason: 'state-schema' };
  const text = readText(paths.journal);
  if (text === null) return { status: 'unchanged' };
  const journal = JSON.parse(text);
  const { host, root, transactionId, entries } = journal;
  if (journal.schemaVersion !== SCHEMA_VERSION) return { status: 'unsupported', reason: 'journal-schema' };
  if (!HOSTS.includes(host) || root !== normalizePath(hostRoot(host, options)) || !transactionId || !Array.isArray(entries)) {
    return { status: 'recovery-needed', reason: 'check-journal-root' };
  }
  const catalog = targetsFor(host, options);
  const allowed = Object.values(catalog).flat();
  if (!entries.every(e => allowed.some(t => e.kind === t.kind && targetKey(e) === targetKey(t))
      && (e.kind !== 'managed' || fileHash(e.beforeContent) === e.preHash))) {
    return { status: 'recovery-needed', host, reason: 'check-journal-targets' };
  }
  if (journal.temps !== undefined) {
    const temps = transactionTemps(paths, entries, transactionId);
    if (!isDeepStrictEqual(temps, journal.temps)) return { status: 'recovery-needed', host, reason: 'check-journal-targets' };
    for (const temp of temps) {
      if (!fs.existsSync(temp)) continue;
      if (fs.lstatSync(path.dirname(temp)).isSymbolicLink()) throw new Error('Setup directory changed');
      fs.unlinkSync(temp);
    }
  }
  // A different host may have committed since the state rename. Never undo
  // a committed transaction just because its journal survived that rename.
  const committed = paths.scoped ? state.hostTransactions?.[host] : state.transactionId;
  if (transactionId === committed) {
    fs.unlinkSync(paths.journal);
    return { status: 'unchanged', host };
  }
  const prior = state.hosts[hostKey(host, root)];
  const managed = allowed.find(target => target.kind === 'managed');
  function covers(ids) {
    if (!Array.isArray(ids)) return false;
    if (journal.ids?.length) return journal.ids.every(id => ids.includes(id));
    // Earlier journals recorded physical keys only. Authorize release only
    // if the user included every affected target in this host's catalog.
    const selected = ids.flatMap(id => ITEMS[id]?.host === host ? catalog[ITEMS[id].group] : []);
    const keys = new Set(selected.map(targetKey));
    return entries.length > 0 && entries.every(entry => keys.has(targetKey(entry)));
  }
  const release = (restore.release === true || covers(restore.release)) &&
    (restore.select === undefined || covers(restore.select));
  const unresolved = [];
  for (const entry of entries.toReversed()) {
    try {
      // Restore the dependency before its reference, even if only the
      // provider was deselected and the file has no journal entry.
      if (managed && entry.kind !== 'managed' &&
          isDeepStrictEqual(entry.before.value, host === 'codex' ? managed.file : PASEO_PROVIDER)) {
        const hash = prior?.targets[targetKey(managed)]?.lastAppliedHash;
        if (!hash || fileHash(readText(managed.file)) !== hash) {
          if (!release) unresolved.push(entry.key);
          continue;
        }
      }
      const value = entry.kind === 'managed' ? entry.beforeContent : entry.before.value;
      const result = applyEntry(entry, value, journal, options, true);
      if (result && !release) unresolved.push(entry.key);
    } catch { unresolved.push(entry.key); }
  }
  const previous = state.guides?.[host];
  const guide = ownedGuide(paths, host, journal.guide);
  if (unresolved.length) {
    let recoveryGuide = redact(guide || ownedGuide(paths, host, previous));
    if (!prior && !guide) {
      // An interrupted first install can predate the guide or the user may
      // have edited it. Reconstruct only the affected keys, never a full config.
      const replacement = prepareGuide(paths, host, state, transactionId, entries);
      const temps = transactionTemps(paths, entries, transactionId);
      writeJson(paths.journal, { ...journal, guide: replacement.record, temps }, fileHash(text), transactionId);
      replacement.write();
      recoveryGuide = replacement.file;
    }
    return { status: 'recovery-needed', host, unresolved, reason: 'preserve-user-edits', recoveryGuide };
  }
  if (guide && previous?.name !== journal.guide.name) {
    assertHash(guide, journal.guide.hash);
    fs.unlinkSync(guide);
  } else if (guide && previous.hash !== journal.guide.hash) {
    atomicWrite(guide, guideContent(host, state), () => {}, journal.guide.hash, transactionId);
  }
  fs.unlinkSync(paths.journal);
  return { status: 'rolled-back', host, released: release };
}

function recoverFromJournal(options = {}) {
  try {
    const paths = setupPaths(options);
    const host = HOSTS.find(host => transactionPaths(paths, host).pending);
    if (!host) return { status: 'unchanged' };
    return withSetupLock(paths => recoverLocked(transactionPaths(paths, host), options), options);
  } catch {
    return { status: 'recovery-needed', reason: 'inspect-recovery-guide' };
  }
}

module.exports = { recoverFromJournal, prepareGuide, transactionTemps, recoverLocked, journalEntries, applyEntry };
