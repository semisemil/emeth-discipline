'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { normalizePath, physicalRoot, paseoRoots, PASEO_PROVIDER } = require('../contracts');
const { readKey, readText } = require('../patch');

function retentionNotice(options, known) {
  const unknown = 'Kept the agent because a Paseo configuration could not be checked. Verify its providers before deletion.';
  try {
    for (const { root, present } of paseoRoots(options, known)) {
      // A previously visible root can disappear with a volume or be redirected.
      // Neither outcome proves that its providers have been removed.
      if ((present && !fs.existsSync(root)) || normalizePath(physicalRoot(root)) !== normalizePath(root)) return unknown;
      const { exists, value } = readKey(readText(path.join(root, 'config.json')), 'json', ['agents', 'providers']);
      if (!exists) continue;
      if (!value || typeof value !== 'object' || Array.isArray(value)) return unknown;
      for (const provider of Object.values(value)) {
        const args = provider?.command;
        if (Array.isArray(args) && args.some((arg, i) => arg === '--agent=emeth' ||
            (arg === '--agent' && args[i + 1] === 'emeth'))) {
          return 'Kept the agent because a Paseo provider still selects it.';
        }
      }
    }
  } catch { return unknown; }
}

const settings = {
  fixedProvider: PASEO_PROVIDER,
  reference: () => PASEO_PROVIDER,
  prepare(entry, prior, options) {
    entry.paseoRoots = paseoRoots(options, prior?.paseoRoots);
    if (entry.selectedIds.includes('antigravity.paseo')) entry.paseoRoots[0].present = true;
  },
  beforeDelete: (options, journal) => retentionNotice(options, journal.paseoRoots),
  guide: ['For a provider, check the complete object, not just its command. Keep the default provider.'],
};

module.exports = { settings };
