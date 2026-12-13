'use strict';

const path = require('node:path');
const { composeEmethPrompt, rulesFile } = require('./rules-prompt');
const host = require('./host');
const { logDiagnostic } = require('./rules-state');
const { settingValue } = require('./settings');
const S = require('../skills/architecture-memory/scripts/storage.js');

function load(input) {
  if (input.hook_event_name === 'SessionStart' && input.source === 'resume') return '';
  const currentHost = host.name();
  const audience = input.hook_event_name === 'SubagentStart' ? 'subagent' : 'main';
  const options = { host: currentHost, audience, model: input.model, records: recordRules(input.cwd), language: language(input) };
  const inherited = currentHost === 'codex' && audience === 'subagent'
    && require('./lite-fork-rules').confirmedLiteFork(input, options);
  const baseline = composeEmethPrompt({ ...options, inherited });
  // SubagentStart carries the parent's session id, so only the main session records its rules.
  if (currentHost === 'codex' && input.hook_event_name === 'SessionStart') {
    const statePath = rulesStatePath(input.session_id);
    if (statePath) saveRules(statePath, snapshot(input.model, baseline).state, input);
  }
  // Codex SessionStart has a separate callback; fresh workers and other hosts need the same policy.
  const context = currentHost !== 'codex' || input.hook_event_name === 'SubagentStart'
    ? require('./work-records-policy').notice(input.cwd) : '';
  return [baseline, context].filter(Boolean).join('\n\n');
}

// Fingerprint the actual main prompt, including conditional rules, without storing its text.
function snapshot(model, prompt) {
  const [header, ...sections] = prompt.split(/(?=^## )/m);
  const headings = sections.map(section => section.split(/\r?\n/, 1)[0]);
  const state = { rules: rulesFile('codex', model), model };
  if (headings.length && new Set(headings).size === headings.length) {
    state.layout = S.hash(JSON.stringify([header, ...headings]));
    state.hashes = sections.map(S.hash);
  }
  return { state, sections };
}

function sectionUpdate(before, after) {
  const [heading, ...lines] = after.trimEnd().split(/\r?\n/);
  const replace = heading + '\nReplace with:\n' + lines.join('\n').replace(/^\n+/, '');
  if (!before) return replace;

  const old = before.trimEnd().split(/\r?\n/).slice(1);
  const drop = old.filter(line => line && !lines.includes(line));
  const add = lines.filter(line => line && !old.includes(line));
  // Line edits must not hide reordered rules, repeated rules or Markdown structure.
  const edits = [...drop, ...add];
  if (!edits.length || new Set(edits).size !== edits.length || edits.some(line => !/^\p{L}/u.test(line))
      || old.filter(line => !drop.includes(line)).join('\n') !== lines.filter(line => !add.includes(line)).join('\n')) {
    return replace;
  }
  const patch = [heading];
  if (drop.length) patch.push('Drop:', ...drop);
  if (add.length) patch.push('Add:', ...add);
  const delta = patch.join('\n');
  return Buffer.byteLength(delta) < Buffer.byteLength(replace) ? delta : replace;
}

function reload(input) {
  if (host.name() !== 'codex' || input.agent_id) return '';
  const statePath = rulesStatePath(input.session_id);
  if (!statePath) return '';
  let previous;
  try { previous = S.jsonFile(statePath, 4096); } catch { previous = undefined; }
  const current = rulesFile('codex', input.model);
  if (previous?.rules === current) return '';
  // No known injection: remember the file but don't claim the session has its contents.
  if (!previous?.rules) {
    saveRules(statePath, { rules: current }, input);
    return '';
  }

  const options = { host: 'codex', audience: 'main', records: recordRules(input.cwd), language: language(input) };
  const prompt = composeEmethPrompt({ ...options, model: input.model });
  const { state, sections } = snapshot(input.model, prompt);
  saveRules(statePath, state, input);

  // A full replacement also retires removed sections and refreshes changed reference roots.
  if (!state.layout || state.layout !== previous.layout || !Array.isArray(previous.hashes)
      || previous.hashes.length !== sections.length) {
    return 'The active model changed. These Emeth rules replace all earlier Emeth rules.\n\n' + prompt;
  }
  if (state.hashes.every((hash, index) => hash === previous.hashes[index])) return '';

  // Reconstruct removed lines only if the old section still matches what the session received.
  let prior;
  try {
    prior = snapshot(previous.model, composeEmethPrompt({ ...options, model: previous.model }));
  } catch {
    // The previous model's rules may no longer be installed. Replace changed sections instead.
  }
  const changes = [];
  sections.forEach((section, index) => {
    if (state.hashes[index] === previous.hashes[index]) return;
    const verified = prior?.state.hashes?.[index] === previous.hashes[index];
    changes.push(sectionUpdate(verified ? prior.sections[index] : null, section));
  });
  return 'The active model changed. Emeth:\n' + changes.join('\n\n');
}

// An unreadable policy keeps the record rules so record roots stay excluded from searches.
function recordRules(cwd) {
  try {
    const policy = require('./work-records-policy').policyFor(cwd);
    return policy.records || policy.enabled;
  } catch {
    return true;
  }
}

// An unreadable settings file must not withhold the shared rules; they are sent without language rules.
function language(input) {
  try {
    return settingValue('language');
  } catch (error) {
    logDiagnostic({ hook: 'language-setting', event: input.hook_event_name, filePath: error.path, error });
    return null;
  }
}

// A failed record must not withhold the rules; the next submission retries it.
function saveRules(statePath, state, input) {
  try {
    S.saveJson(statePath, state);
  } catch (error) {
    logDiagnostic({ hook: 'rules-file', event: input.hook_event_name, filePath: statePath, error });
  }
}

function rulesStatePath(sessionId) {
  const data = host.dataDir();
  if (!data || typeof sessionId !== 'string' || !sessionId) return null;
  return path.join(data, 'rules-files', `${S.hash(sessionId)}.json`);
}

module.exports = { load, reload };
