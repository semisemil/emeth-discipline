'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const {
  SCHEMA_VERSION, HOSTS, PASEO_PROVIDER, targetsFor, targetKey, hostRoot, normalizePath, physicalRoot, setupPaths, redact,
} = require('./contracts');
const { readText, readKey, patchKey, visitTomlValues, fileHash, atomicWrite, assertHash } = require('./patch');
const { readState, withSetupLock } = require('./storage');
const { observe } = require('./plan');

function writeRecoveryGuide(host, state, options) {
  if (!HOSTS.includes(host)) throw new Error('Unknown host');
  const file = path.join(setupPaths(options).recovery, host + '.md');
  const targets = Object.values(state.hosts).filter(h => h.host === host).flatMap(h => Object.values(h.targets));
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
  const content = lines.join('\n');
  if (readText(file) !== content) atomicWrite(file, content, () => {});
  return file;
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
  const text = readText(catalog.provider[0].file);
  const providers = readKey(text, 'json', ['agents', 'providers']).value;
  return Object.values(providers || {}).some(p => JSON.stringify(p?.command || '').includes('emeth'));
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

function applyEntry(entry, value, host, options, inverse = false) {
  const { file, kind, key, before, after } = entry;
  const text = readText(file);
  const expected = inverse ? after : before;
  const desired = inverse ? before : after;
  const actual = observe(entry, text);
  if (inverse && matches(actual, desired)) return;
  if (!matches(actual, expected) || (!inverse && fileHash(text) !== entry.preHash)) {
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
  }, fileHash(text));
}

function recoverLocked(paths, options) {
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
  // A crash after the state rename but before unlinking the journal is a
  // committed transaction. Reversing it would orphan live ownership records.
  if (transactionId === state.transactionId) {
    fs.unlinkSync(paths.journal);
    return { status: 'unchanged', host };
  }
  const allowed = Object.values(targetsFor(host, options)).flat();
  if (!entries.every(e => allowed.some(t => e.kind === t.kind && targetKey(e) === targetKey(t))
      && (e.kind !== 'managed' || fileHash(e.beforeContent) === e.preHash))) {
    return { status: 'recovery-needed', host, reason: 'check-journal-targets' };
  }
  const unresolved = [];
  for (const entry of entries.reverse()) {
    try {
      const value = entry.kind === 'managed' ? entry.beforeContent : entry.before.value;
      if (applyEntry(entry, value, host, options, true) === 'retained') unresolved.push(entry.key);
    } catch { unresolved.push(entry.key); }
  }
  if (unresolved.length) return { status: 'recovery-needed', host, unresolved, reason: 'preserve-user-edits' };
  writeRecoveryGuide(host, state, options);
  fs.unlinkSync(paths.journal);
  return { status: 'rolled-back', host };
}

function recoverFromJournal(options = {}) {
  try {
    if (readText(setupPaths(options).journal) === null) return { status: 'unchanged' };
    return withSetupLock(paths => recoverLocked(paths, options), options);
  } catch {
    return { status: 'recovery-needed', reason: 'inspect-recovery-guide' };
  }
}

module.exports = { recoverFromJournal, writeRecoveryGuide, recoverLocked, journalEntries, applyEntry };
