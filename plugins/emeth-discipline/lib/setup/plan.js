'use strict';

const { isDeepStrictEqual } = require('node:util');
const {
  SCHEMA_VERSION, HOSTS, ITEMS, pluginVersion, normalizePath, hostKey, targetKey,
  setupPaths, hostRoot, targetsFor, compareVersions, sha256, redact,
} = require('./contracts');
const { readState, claimedElsewhere, transactionPaths } = require('./storage');
const { readText, fileHash, readKey, patchKey } = require('./patch');
const hostSettings = require('./hosts/settings');

function canonical(value) {
  return JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
}

function reject(status, reason, ids = []) {
  return { result: { status, reason, ids } };
}

function selection(request, previous) {
  const { host, select = [], deselect = [], replace = [], release = [] } = request;
  const valid = ids => Array.isArray(ids) && ids.every(id => typeof id === 'string'
    && Object.hasOwn(ITEMS, id) && ITEMS[id].host === host);
  if (!HOSTS.includes(host) || ![select, deselect, replace, release].every(valid)
      || Object.keys(request).some(key => !['host', 'select', 'deselect', 'replace', 'release', 'expect'].includes(key))
      || select.some(id => deselect.includes(id)) || replace.some(id => !select.includes(id))
      || release.some(id => !deselect.includes(id))) return reject('unsupported', 'invalid-selection');
  const selectedIds = [...new Set([...previous, ...select])].filter(id => !deselect.includes(id)).sort();
  const missing = selectedIds.filter(id => ITEMS[id].requires && !selectedIds.includes(ITEMS[id].requires));
  if (missing.length) return reject('conflict', 'missing-dependency', missing);
  const groups = [...new Set([...select, ...deselect.filter(id => previous.includes(id))].map(id => ITEMS[id].group))].sort();
  return { groups, selectedIds };
}

function proposedValue(target, settings, targets, item) {
  if (target.kind === 'managed') {
    if (typeof item.content !== 'string' || !item.content.trim()) throw new Error('Missing managed content');
    return item.content;
  }
  return settings.reference ? settings.reference(targets) : settings.value(target, item);
}

function conflict(reason, ids, target, before, after) {
  const prepared = reject('conflict', reason, ids);
  prepared.result.conflicts = [{ ...target, ids, before: redact(before.value), after: redact(after) }];
  return prepared;
}

function observe(target, text) {
  if (target.kind === 'managed') return text === null ? { exists: false } : { exists: true, value: fileHash(text) };
  return readKey(text, target.kind, target.key);
}

function plan(request, options, state) {
  const { host, select = [], deselect = [], replace = [], release = [] } = request;
  if (state.schemaVersion !== SCHEMA_VERSION) return reject('unsupported', 'state-schema');
  const paths = setupPaths(options);
  const { pending } = transactionPaths(paths, host);
  if (pending) return { result: pending };
  const root = hostRoot(host, options);
  const key = hostKey(host, root);
  const prior = state.hosts[key];
  const selectionPlan = selection(request, prior?.selectedIds || []);
  if (selectionPlan.result) return selectionPlan;
  const { selectedIds, groups } = selectionPlan;
  const version = options.pluginVersion || pluginVersion;
  if (!groups.length || (options.refresh && (deselect.length || replace.length ||
      select.some(id => !prior?.selectedIds.includes(id))))) return reject('unchanged', 'no-selection');
  if (compareVersions(version, prior?.lastPluginVersion || version) < 0) return reject('unchanged', 'older-plugin');

  const ids = selectedIds.filter(id => groups.includes(ITEMS[id].group));
  const targets = targetsFor(host, options);
  const proposal = ids.length ? options.adapter?.propose({
    host, root, env: options.env || process.env, paths, selectedIds: [...selectedIds], ids: [...ids],
  }) : { items: [] };
  const items = new Map();
  for (const item of proposal?.items || []) {
    if (!ids.includes(item.id) || items.has(item.id) || item.path || item.command || item.file || item.patch) {
      return reject('unsupported', 'invalid-proposal');
    }
    items.set(item.id, item);
  }
  const unsupported = ids.filter(id => items.get(id)?.supported !== true);
  if (unsupported.length) return reject(proposal?.conflict ? 'conflict' : 'unsupported', proposal?.reason || 'unsupported-item', unsupported);

  const entry = {
    host, root: normalizePath(root), selectedIds, lastPluginVersion: version,
    lastHostVersion: redact(proposal.hostVersion ?? prior?.lastHostVersion ?? null),
    status: 'applied-pending-session', targets: { ...prior?.targets },
  };
  const settings = hostSettings[host];
  settings.prepare?.(entry, prior, options);
  const operations = [], observations = [], changes = [], preserved = [];
  for (const group of groups) {
    const owners = ids.filter(id => ITEMS[id].group === group);
    const base = owners.find(id => !ITEMS[id].requires) || owners[0];
    const item = items.get(base);
    const groupIds = owners.length ? owners : deselect.filter(id => ITEMS[id].group === group);
    const oldTargets = Object.values(prior?.targets || {}).filter(t => t.ids.some(id => ITEMS[id].group === group));
    if (oldTargets.some(old => !targets[group].some(t => targetKey(t) === targetKey(old)))) {
      return reject('conflict', 'target-moved', groupIds);
    }
    for (const target of targets[group]) {
      const physical = targetKey(target);
      const old = prior?.targets[physical];
      const managed = target.kind === 'managed';
      if (claimedElsewhere(state.hosts, key, target)) return reject('conflict', 'already-owned', groupIds);
      if (!old && (!owners.length || options.refresh || oldTargets.length)) {
        return reject('conflict', 'ownership-missing', groupIds);
      }
      const text = readText(target.file);
      const before = observe(target, text);
      const drift = old && (!before.exists || !isDeepStrictEqual(before.value,
        managed ? old.lastAppliedHash : old.lastAppliedValue));
      if (drift && (owners.length || !old.ids.every(id => release.includes(id)))) {
        return conflict('user-edit-release-or-restore', old.ids, target, before, old.originalValue);
      }
      const change = settings.transition && !drift
        ? settings.transition({ targets, prior, target, before, selecting: owners.length > 0 }, options) : {};
      const { reclaim, retained, blocked } = change;
      if (blocked) return conflict(blocked, groupIds, target, before, old?.originalValue);
      const value = owners.length ? proposedValue(target, settings, targets, item)
        : old.originallyExisted ? old.originalValue : undefined;
      if (!old && before.exists && !reclaim) {
        if (managed || settings.fixedProvider) return conflict('user-owned', owners, target, before);
        if (before.value !== null && (typeof before.value !== 'string' || redact(before.value) !== before.value)) {
          return reject('conflict', 'ambiguous-value', owners);
        }
        if (!replace.includes(base)) {
          return conflict('replacement-required', owners, target, before, value);
        }
      }
      if (retained) entry.retained = retained;
      const after = retained ? before
        : value === undefined ? { exists: false } : { exists: true, value: managed ? sha256(value) : value };
      const compatibility = sha256(canonical(owners.map(id => items.get(id).compatibility ?? null)));
      if (options.refresh && (!isDeepStrictEqual(owners, old.ids) ||
          !isDeepStrictEqual(compatibility, old.compatibility) ||
          (!managed && !isDeepStrictEqual(after.value, old.lastAppliedValue)))) {
        return reject('conflict', 'approval-required', owners);
      }
      if (owners.length) {
        // If Setup created a shared JSON ancestor in an earlier transaction,
        // the last sibling released must still know it can prune that ancestor.
        const siblings = Object.values(prior?.targets || {}).filter(t => t.file === target.file
          && t.key[0] === target.key[0] && t.missingAt === 0);
        entry.targets[physical] = {
          ...target, ids: owners, compatibility,
          originallyExisted: old ? old.originallyExisted : before.exists && !reclaim,
          originalValue: old ? old.originalValue : reclaim ? undefined : before.value,
          missingAt: old ? old.missingAt : siblings.length ? 0 : before.missingAt,
          lastAppliedValue: managed ? undefined : value,
          lastAppliedHash: managed ? after.value : sha256(canonical(value)),
          pluginVersion: version, hostVersion: entry.lastHostVersion,
        };
      } else delete entry.targets[physical];
      observations.push({ ...target, before, after, hash: fileHash(text), compatibility });
      if (drift) {
        preserved.push({ ...target, ids: old.ids });
        continue;
      }
      // A newly owned reference may already have the selected value. Include
      // its original in the recovery journal without rewriting the setting.
      const unchanged = before.exists === after.exists && isDeepStrictEqual(before.value, after.value);
      if (unchanged && old) continue;
      if (!managed) patchKey(text, target.kind, target.key, value, old?.missingAt);
      operations.push({ ...target, before, after, value, originalHash: fileHash(text), pruneFrom: old?.missingAt });
      if (unchanged) continue;
      const fixed = !managed && settings.fixedProvider;
      changes.push({ ...target, ids: groupIds,
        before: fixed && before.exists ? structuredClone(fixed) : redact(before.value),
        after: fixed && after.exists ? structuredClone(fixed) : redact(after.value),
        originallyExisted: before.exists, removing: !after.exists });
    }
  }
  const planDigest = sha256(canonical({
    schemaVersion: SCHEMA_VERSION, host, root: entry.root, version, hostVersion: entry.lastHostVersion,
    select: [...new Set(select)].sort(), deselect: [...new Set(deselect)].sort(),
    replace: [...new Set(replace)].sort(), release: [...new Set(release)].sort(),
    selectedIds, prior, observations, runtimeDigest: proposal.runtimeDigest, paseoRoots: entry.paseoRoots, retained: entry.retained,
    contentHashes: ids.map(id => items.get(id).content === undefined ? null : sha256(items.get(id).content)),
  }));
  // An apply installs content before references. Restoration reverses that order.
  const order = op => op.kind !== 'managed' ? 1 : op.after.exists ? 0 : 2;
  operations.sort((a, b) => order(a) - order(b));
  const result = { status: 'unchanged', host, root: entry.root, selectedIds, changes, preserved, planDigest };
  if (entry.retained) Object.assign(result, { retained: [entry.retained.file], notice: entry.retained.notice });
  return { result, key, entry, operations };
}

function buildPlan(request, options = {}, state) {
  if (!HOSTS.includes(request?.host)) return reject('unsupported', 'unknown-host');
  try {
    const prepared = plan(request, options, state || readState(options));
    prepared.result.host = request.host;
    return prepared;
  } catch {
    const failure = reject('conflict', 'check-config-and-adapter');
    failure.result.host = request.host;
    return failure;
  }
}

// The execution data (including distributed content) never crosses the CLI
// boundary. apply reconstructs it from the approved IDs under the global lock.
function createPlan(request, options) {
  return buildPlan(request, options).result;
}

module.exports = { createPlan, buildPlan, observe };
