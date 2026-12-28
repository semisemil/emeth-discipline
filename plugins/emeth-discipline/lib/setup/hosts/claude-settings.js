'use strict';

const { conflictKey, sha256 } = require('../contracts');

const excludeSearch = 'claude.no-glob-grep';
const searchTools = ['Glob', 'Grep'];

// Single exclusions never authorize excluding both tools. Keep the original
// and last applied values so an old selection can still be restored.
function readLegacySearch(entry, conflicts) {
  const old = ['claude.no-glob', 'claude.no-grep'].filter(id => entry.selectedIds.includes(id));
  if (!old.length) return;
  const target = Object.values(entry.targets).find(t => t.ids.includes('claude.agent'));
  if (!target || !old.every(id => target.ids.includes(id))) throw new Error('Invalid Setup ownership');
  for (const id of old) delete conflicts[conflictKey('claude', entry.root, id)];
  for (const ids of [entry.selectedIds, target.ids]) {
    for (const id of old) ids.splice(ids.indexOf(id), 1);
    if (old.length === 2) ids.push(excludeSearch);
    ids.sort();
  }
  if (old.length === 2 && target.compatibility === sha256(JSON.stringify([searchTools, ...searchTools]))) {
    target.compatibility = sha256(JSON.stringify([searchTools, searchTools]));
  }
}

function value(target, item) {
  if (target.key[0] === 'agent' && typeof item.value === 'string' && /^emeth-discipline:emeth(?:-[a-z0-9-]+)?$/.test(item.value)) {
    return item.value;
  }
  if (target.key[0] === 'skillOverrides' && ['name-only', 'user-invocable-only', 'off', 'on'].includes(item.value)) return item.value;
  throw new Error('Invalid Setup proposal');
}

module.exports = { excludeSearch, searchTools, settings: { migrate: readLegacySearch, value } };
