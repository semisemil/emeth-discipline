'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { homeDir, physicalRoot, normalizePath, targetsFor, targetKey } = require('../contracts');
const { readText } = require('../patch');
const { visitTomlValues } = require('./codex-config');

function files({ prompt }) {
  return { managed: prompt.find(t => t.kind === 'managed'), reference: prompt.find(t => t.kind === 'toml') };
}

// Codex expands ~ using the native Windows profile, not an overridden
// USERPROFILE or CODEX_HOME. Other relative paths use the config layer.
function resolveInstructions(config, value, options) {
  if (value === '~' || value.startsWith('~/') || (process.platform === 'win32' && value.startsWith('~\\'))) {
    const home = process.platform === 'win32' ? os.userInfo().homedir : homeDir(options, options.env || process.env);
    return path.join(home, value.slice(2));
  }
  return path.resolve(path.dirname(config.file), value);
}

function readableInstructions(config, value, options) {
  try {
    const file = resolveInstructions(config, value, options);
    if (!fs.statSync(file).isFile()) return false;
    // Match Rust str::trim: U+0085 is whitespace, U+FEFF is not.
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(fs.readFileSync(file));
    return /\P{White_Space}/u.test(text);
  } catch {
    return false;
  }
}

// Check both separate --profile files and legacy inline profiles. Only the
// top-level key in config.toml belongs to Setup.
function retentionNotice(targets, options, restoring) {
  try {
    const { reference: config, managed } = files(targets);
    const root = path.dirname(config.file);
    const destination = normalizePath(physicalRoot(managed.file));
    const profiles = fs.readdirSync(root).filter(name => /^[a-z0-9_-]+\.config\.toml$/i.test(name));
    for (const name of [path.basename(config.file), ...profiles]) {
      let retained = false;
      const file = path.join(root, name);
      visitTomlValues(readText(file), (key, value) => {
        if (retained || key.at(-1) !== config.key[0] || typeof value !== 'string') return;
        if (key.length !== 1 && !(key.length === 3 && key[0] === 'profiles')) return;
        // Preview the reference after restore. A user-edited reference stays in place on release.
        if (restoring && file === config.file && key.length === 1 && value === restoring.lastAppliedValue) {
          if (!restoring.originallyExisted) return;
          value = restoring.originalValue;
        }
        retained = normalizePath(physicalRoot(resolveInstructions(config, value, options))) === destination;
      });
      if (retained) return 'Kept the prompt because a Codex setting still references it.';
    }
  } catch {
    return 'Kept the prompt because a Codex configuration could not be checked. Verify the profiles before deletion.';
  }
}

function retainedDestination(targets, retained, actual, options) {
  // Deleting the file does not remove the profile's reference to its path.
  if (retained.file !== files(targets).managed.file || (actual.exists && retained.hash !== actual.value) ||
      retentionNotice(targets, options)) return 'user-owned';
  return actual.exists ? 'retained' : 'absent';
}

// The catalog determines both paths. A proposal supplies the body, never its destination.
function transition({ targets, prior, target, before, selecting }, options) {
  const { managed, reference } = files(targets);
  if (selecting) {
    if (target === reference || !prior?.retained) return {};
    const destination = retainedDestination(targets, prior.retained, before, options);
    return destination === 'user-owned' ? { blocked: destination } : { reclaim: destination === 'retained' };
  }
  const owner = prior.targets[targetKey(reference)];
  if (target === reference) {
    if (owner.originallyExisted && !readableInstructions(reference, owner.originalValue, options)) {
      return { blocked: 'original-instructions-unavailable' };
    }
    return {};
  }
  const notice = retentionNotice(targets, options, owner);
  return notice ? { retained: { file: managed.file, hash: before.value, notice } } : {};
}

const settings = {
  reserveRetained: true,
  transition,
  reference: targets => files(targets).managed.file,
  beforeDelete(options, journal, inverse) {
    const notice = retentionNotice(targetsFor('codex', options), options);
    if (notice && !inverse) throw new Error('Codex prompt references changed');
    return notice;
  },
  beforeRestore(entry, value, options) {
    if (!readableInstructions(entry, value, options)) return 'original-instructions-unavailable';
  },
  guide: [
    'For TOML, edit only the top-level key, not a profile or table.',
    'Keep the current reference until the previous instructions file is readable, non-empty UTF-8.',
    'Check all *.config.toml profiles and legacy profile tables for references before deleting the prompt.',
  ],
};

module.exports = { files, retainedDestination, settings };
