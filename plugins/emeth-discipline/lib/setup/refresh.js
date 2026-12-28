'use strict';

const fs = require('node:fs');
const { activeHost } = require('../host');
const {
  HOSTS, ITEMS, SCHEMA_VERSION, pluginVersion, compareVersions, hostKey, hostRoot, setupPaths,
  targetsFor, targetKey, conflictKey,
} = require('./contracts');
const { readState, applyPlan, updateConflict } = require('./state');
const { transactionPaths } = require('./storage');
const { ownershipConflict, createHostPlanAdapter } = require('./hosts');

function refresh(input, options = {}) {
  const unchanged = { status: 'unchanged' };
  if (input.hook_event_name !== 'SessionStart' || input.agent_id ||
      ['resume', 'compact'].includes(input.session_source || input.source)) return unchanged;
  const env = options.env || process.env;
  const host = activeHost(env);
  if (!HOSTS.includes(host)) return unchanged;
  const paths = setupPaths(options);
  if (!fs.existsSync(paths.state)) return unchanged;
  const state = readState(options);
  if (state.schemaVersion !== SCHEMA_VERSION) return unchanged;
  const root = hostRoot(host, options);
  const entry = state.hosts[hostKey(host, root)];
  const version = options.pluginVersion || pluginVersion;
  if (!entry?.selectedIds.length || compareVersions(version, entry.lastPluginVersion) < 0) return unchanged;
  if (transactionPaths(paths, host).pending) return unchanged;
  const targets = targetsFor(host, options);
  const hostVersion = { codex: env.CODEX_VERSION, claude: env.CLAUDE_CODE_VERSION, antigravity: env.ANTIGRAVITY_VERSION }[host];
  const maintenance = { ...options, refresh: true, adapter: options.adapter || createHostPlanAdapter(host, options) };
  const notices = [];
  const results = [];
  // Multiple Claude choices share a single physical key. Other groups may
  // advance even when one key is blocked, so compare each target's version.
  for (const group of new Set(entry.selectedIds.map(id => ITEMS[id].group))) {
    const select = entry.selectedIds.filter(id => ITEMS[id].group === group);
    const records = targets[group].map(target => entry.targets[targetKey(target)]);
    if (records.some(record => !record)) continue;
    try {
      const edited = ownershipConflict(entry, targets[group]);
      const pending = id => state.conflicts[conflictKey(host, root, id)];
      if (edited) {
        for (const id of select.filter(id => !pending(id))) {
          const claim = updateConflict({ host, id, active: true }, maintenance);
          if (claim.notify) notices.push(id);
        }
        results.push({ status: 'conflict', ids: select });
        continue;
      }
      for (const id of select.filter(pending)) updateConflict({ host, id, active: false }, maintenance);
      const changed = records.some(record => record.pluginVersion !== version ||
        (/^v?\d+\.\d+\.\d+$/.test(hostVersion) && hostVersion !== record.hostVersion));
      if (!changed) continue;
      const result = applyPlan({ host, select }, maintenance);
      results.push({ status: result.status, ids: select, deferred: result.deferred });
      if (result.deferred || result.status === 'recovery-needed') break;
    } catch {
      results.push({ status: 'conflict', ids: select });
    }
  }
  const result = { host, results };
  if (notices.length) result.notice = 'Emeth: settings conflict paused ' + notices.join(', ') + '. See setup status.';
  return result;
}

module.exports = { refresh };
