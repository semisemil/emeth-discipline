#!/usr/bin/env node
'use strict';

const { HOSTS, ITEMS } = require('../../../lib/setup/contracts');
const { discover, inspect, status } = require('../../../lib/setup/inspect');
const { createHostPlanAdapter } = require('../../../lib/setup/hosts');
const { createPlan } = require('../../../lib/setup/plan');
const { applyPlan, restoreSelections } = require('../../../lib/setup/state');

const flags = {
  inspect: ['host', 'discover'], measure: ['host', 'select'],
  plan: ['host', 'select', 'deselect', 'replace', 'release'],
  apply: ['host', 'select', 'deselect', 'replace', 'release', 'expect'],
  status: ['host'], restore: ['host', 'select', 'release'],
};

function parse(command, args) {
  if (!Object.hasOwn(flags, command)) return;
  const input = {};
  while (args.length) {
    const option = args.shift();
    const key = option.slice(2);
    if (!option.startsWith('--') || !flags[command].includes(key) || Object.hasOwn(input, key)) return;
    if (key === 'discover') input.discover = true;
    else if (key === 'host' || key === 'expect') input[key] = args.shift();
    else {
      const ids = [];
      while (args.length && !args[0].startsWith('--')) ids.push(args.shift());
      if (!ids.length && (key === 'select' || key === 'deselect')) return;
      input[key] = [...new Set(ids)];
    }
  }
  if (command === 'status' && !Object.hasOwn(input, 'host')) return input;
  if (input.discover && input.host === 'all') return input;
  if (!HOSTS.includes(input.host)) return;
  if (command === 'apply' && !/^[a-f0-9]{64}$/.test(input.expect)) return;
  if (command === 'measure' && !input.select) return;
  if (input.replace && !input.replace.length) input.replace = input.select;
  if (input.release && !input.release.length && command !== 'restore') input.release = input.deselect;
  for (const key of ['select', 'deselect', 'replace', 'release']) {
    if (Object.hasOwn(input, key) && !input[key]?.every(id => Object.hasOwn(ITEMS, id) && ITEMS[id].host === input.host)) return;
  }
  return input;
}

function run(command, input) {
  const { host } = input;
  if (input.discover) return { hosts: discover({ hosts: host === 'all' ? HOSTS : [host] }) };
  if (command === 'inspect') return inspect(input);
  if (command === 'status') return host ? status(input) : { hosts: HOSTS.map(host => status({ host })) };
  if (command === 'measure') return { host, status: 'unsupported', reason: 'no-isolated-renderer' };
  const options = { adapter: createHostPlanAdapter(host) };
  if (command === 'restore') {
    if (input.release?.length === 0) input.release = true;
    return restoreSelections(input, options);
  }
  if (command === 'apply') return applyPlan(input, options);
  return createPlan(input, options);
}

const args = process.argv.slice(2);
const command = !args.length || args[0].startsWith('--') ? 'status' : args.shift();
const hostArg = args[args.indexOf('--host') + 1];
const input = parse(command, [...args]);
let output;
try {
  output = input ? run(command, input) : { status: 'unsupported', reason: 'invalid-command-or-selection' };
} catch {
  output = { status: 'recovery-needed', reason: 'check-setup-storage' };
}
if (['conflict', 'unsupported', 'recovery-needed', 'rolled-back', 'failed'].includes(output.status) || output.deferred) {
  output.host ??= HOSTS.includes(hostArg) ? hostArg : null;
  if (!output.ids?.length) output.ids = [...new Set(args.filter(id => Object.hasOwn(ITEMS, id)))];
  output.action = output.reason === 'no-isolated-renderer' ? 'No isolated comparison is available for this host. Savings are unknown.'
    : output.reason === 'invalid-command-or-selection' ? 'Use a supported command and only IDs from inspect.'
    : output.reason === 'pending-journal' ? 'Check the recovery guide and use restore on the interrupted host.'
    : output.reason === 'preserve-user-edits' ? 'Check the recovery guide. Use restore --host ' + output.host + ' --release to keep edits and give up ownership.'
    : output.status === 'rolled-back' ? 'The interrupted change was rolled back. Retry the requested operation.'
    : output.reason === 'replan' ? 'Inspect the changed values and plan again.'
    : output.reason === 'approval-required' ? 'Keep the earlier selection, explicitly select the new version, or restore the original.'
    : output.reason === 'original-instructions-unavailable' ? 'Keep the current prompt. Restore a readable, non-empty UTF-8 file at the previous model_instructions_file path, then retry restore.'
    : output.reason === 'codex-installation-changed' ? 'The active Codex plugin differs from this Setup. Reopen Setup from the active installation.'
    : output.reason?.startsWith('codex-hook-trust-') ? 'Review the Emeth Rules SessionStart hook in Codex /hooks. Retry after trusting the current installation.'
    : output.reason === 'user-owned' && output.host === 'codex' ? 'Keep the existing file. Check its profile references and compare it with the recovery guide before reselecting.'
    : output.reason === 'already-owned' && output.host === 'codex' ? 'Another CODEX_HOME reserves this path. Check its profiles and use Setup in that home to release the path first.'
    : output.reason === 'owned-setting-conflict' ? 'Check file access and syntax. Compare the owned value with the recovery guide before retrying.'
    : output.reason === 'replacement-required' ? 'Compare the current value and explicitly select replacement or keep it.'
    : output.reason === 'user-edit-release-or-restore' ? 'Keep edits with restore --select ID --release or restore the installed value.'
    : 'Check host availability and setup status before retrying.';
  process.exitCode = 1;
}
process.stdout.write(JSON.stringify(output) + '\n');
