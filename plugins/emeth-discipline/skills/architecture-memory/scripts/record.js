#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const S = require('./storage.js');
const { loadArchitecture, parseManifest, readArchitectureDocument } = require('../../../dashboard/architecture.js');
const { recordsFromSources, receiptFor, sections } = require('./memory.js');
const { MANIFEST } = S;
const JOURNAL = `${S.WORK}/record.json`;
const JOURNAL_LIMIT = 128 * 1024 * 1024;
const INITIAL_CONTEXT = '# Project context\n\nThis memory covers recorded topics only. The codebase has not been surveyed.\n';

function publish(directory, entries) {
  const file = S.safePath(directory, JOURNAL);
  let journal = S.jsonFile(file, JOURNAL_LIMIT);
  if (!journal) {
    journal = { entries: entries.filter(entry => S.hash(entry.after) !== entry.before) };
    if (!journal.entries.length) return false;
  }
  if (!Array.isArray(journal.entries) || Buffer.byteLength(JSON.stringify(journal, null, 2)) >= JOURNAL_LIMIT) S.fail('memory-journal-invalid', 'Invalid or oversized record publication journal');
  const targets = new Set();
  for (const entry of journal.entries) {
    if (!entry || typeof entry.path !== 'string' || targets.has(entry.path.toLowerCase())
        || !(entry.before === null || typeof entry.before === 'string' && /^[0-9a-f]{64}$/.test(entry.before))
        || typeof entry.after !== 'string' || entry.path !== MANIFEST && (!entry.path.endsWith('.md') || entry.path.startsWith('.architecture-memory/'))
        || Buffer.byteLength(entry.after) > (entry.path === MANIFEST ? 256 * 1024 : 2 * 1024 * 1024)) {
      S.fail('memory-journal-invalid', 'Invalid record publication target');
    }
    targets.add(entry.path.toLowerCase());
    const target = S.safePath(directory, entry.path);
    const current = S.hash(S.textFile(target));
    if (current !== entry.before && current !== S.hash(entry.after)) S.fail('memory-target-changed', `Concurrent edit preserved: ${entry.path}`);
  }
  if (!fs.existsSync(file)) S.saveJson(file, journal);
  for (const entry of journal.entries) {
    const target = S.safePath(directory, entry.path);
    const current = S.hash(S.textFile(target));
    if (current !== entry.before && current !== S.hash(entry.after)) S.fail('memory-target-changed', `Concurrent edit preserved: ${entry.path}`);
    if (current !== S.hash(entry.after)) S.atomicWrite(target, entry.after);
  }
  fs.unlinkSync(file);
  return true;
}

function ensureMemory(project, options = {}) {
  project = fs.realpathSync(project);
  const directory = S.architectureRoot(project);
  const root = path.relative(project, directory).split(path.sep).join('/');
  if (fs.existsSync(directory) && !fs.existsSync(S.safePath(directory, MANIFEST))
      && fs.readdirSync(directory).some(name => !['.architecture-memory', '.emeth-project.json'].includes(name))) {
    if (!fs.existsSync(S.safePath(directory, JOURNAL))) S.fail('memory-root-conflict', 'Preserve existing unregistered architecture documents');
  }
  S.prepareRoot(project, directory);
  return S.exclusive(directory, () => {
    const pending = S.jsonFile(S.safePath(directory, `${S.WORK}/state.json`), 128 * 1024 * 1024);
    if (pending && pending.phase !== 'applied') S.fail('memory-work-pending', 'Finish the pending memory operation before connecting');
    const journal = S.jsonFile(S.safePath(directory, JOURNAL), JOURNAL_LIMIT);
    if (journal) publish(directory, []);
    const existing = S.textFile(S.safePath(directory, MANIFEST), 256 * 1024);
    if (existing !== null) {
      return parseManifest(existing, { allowDisabled: true }).managed ? { status: 'current', root } : { status: 'disabled' };
    }
    const language = Intl.getCanonicalLocales(options.language || 'en')[0];
    const manifest = { schema_version: 2, managed: true, language,
      git_checkpoint: { revision: null, branch_at_check: null, checked_at: null },
      documents: [{ id: 'context', kind: 'context', path: '04-context.md', order: 0, verified_at: null, source_revision: null }] };
    publish(directory, [
      { path: '04-context.md', before: null, after: language.startsWith('ko') ? '# 프로젝트 맥락\n\n기록한 주제만 포함한다. 코드베이스 전체를 분석한 상태는 아니다.\n' : INITIAL_CONTEXT },
      { path: MANIFEST, before: null, after: JSON.stringify(manifest, null, 2) + '\n' },
    ]);
    return { status: 'created', root };
  });
}


function preparePatch(state, sources, options, payload) {
  const directory = state.architectureRoot;
  const project = state.projectRoot;
  const corpus = recordsFromSources(state, new Map([...sources].map(([file, body]) => [file, body ?? ''])));
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) S.fail('memory-patch-invalid', 'Supply a patch object');
  const hasBatch = payload.documents !== undefined || payload.moves !== undefined;
  if (hasBatch && (payload.edits || payload.intro || options.document || options.path || options.kind)) {
    S.fail('memory-patch-invalid', 'Use either documents/moves or a single-document patch');
  }
  const patches = hasBatch ? (payload.documents || []) : [{ ...options, ...payload }];
  const moves = hasBatch ? (payload.moves || []) : [];
  if (!Array.isArray(patches) || !Array.isArray(moves) || (!patches.length && !moves.length)) {
    S.fail('memory-patch-invalid', 'Supply nonempty documents or moves');
  }
  const documents = new Set();
  const touched = new Set();
  const working = new Map();
  function ensureWorking(document) {
    if (!working.has(document.id)) {
      const before = sources.get(document.path) ?? null;
      working.set(document.id, { document, before, replacements: [], additions: [] });
    }
    return working.get(document.id);
  }
  for (const item of patches) {
    if (!item || typeof item.document !== 'string' || documents.has(item.document)) S.fail('memory-patch-invalid', 'Each document needs a unique ID');
    documents.add(item.document);
    let document = state.manifest.documents.find(doc => doc.id === item.document);
    if (!document) {
      if (!item.path || !item.kind) S.fail('memory-document-required', 'A new document needs path and kind');
      document = { id: item.document, path: item.path, kind: item.kind, order: state.manifest.documents.length * 10, verified_at: null, source_revision: null };
      state.manifest.documents.push(document);
      parseManifest(JSON.stringify(state.manifest));
      if (S.textFile(S.safePath(directory, document.path)) !== null) S.fail('memory-target-exists', 'Preserve the existing unregistered file');
    } else if (item.path && item.path !== document.path || item.kind && item.kind !== document.kind) S.fail('memory-patch-invalid', 'Patch does not move or reclassify an existing document');
    if (!Array.isArray(item.edits) || (!item.edits.length && !item.intro)) S.fail('memory-patch-invalid', 'Supply edits or an intro change');
    const slot = ensureWorking(document);
    for (const edit of item.edits) {
      if (!edit || typeof edit.id !== 'string' || touched.has(edit.id) || (edit.text !== null && typeof edit.text !== 'string')) S.fail('memory-patch-invalid', 'Each edit needs a unique id and text or null');
      if (edit.text !== null && (!/^## /u.test(edit.text.trim()) || sections(edit.text.trim()).sections.length !== 1)) S.fail('memory-patch-invalid', 'Each replacement contains one routed level-2 section');
      touched.add(edit.id);
      const record = corpus.byId.get(edit.id);
      if (record) {
        const recordPath = path.relative(project, path.join(directory, document.path)).split(path.sep).join('/');
        if (record.path !== recordPath || edit.expected !== receiptFor(record)) S.fail('memory-record-changed', `Read the current record before editing: ${edit.id}`);
        const original = slot.before.slice(record.start, record.end);
        const replacement = edit.text === null ? '' : edit.text.trim() + original.slice(original.trimEnd().length);
        slot.replacements.push({ start: record.start, end: record.end, text: replacement });
      } else {
        if (edit.expected !== null || edit.text === null) S.fail('memory-record-changed', `Record is absent: ${edit.id}`);
        slot.additions.push(edit.text.trim());
      }
    }
    if (item.intro) {
      const parsed = sections(slot.before || '');
      const intro = slot.before === null ? null : parsed.intro || (parsed.sections.length === 1 && !/^## /u.test(parsed.sections[0].text) ? slot.before.trim() : '');
      if (item.intro.before !== intro) S.fail('memory-record-changed', `Read the current document introduction: ${document.id}`);
      const replacement = item.intro.after;
      if (typeof replacement !== 'string' || sections(`${replacement.trim()}\n\n## sentinel\n`).intro !== replacement.trim()
          || replacement.includes('<!-- am:')) S.fail('memory-patch-invalid', 'Introduction must precede routed sections');
      const original = slot.before || '';
      const start = original.length - original.trimStart().length;
      slot.replacements.push({ start, end: start + (intro || '').length, text: replacement.trim() + (intro ? '' : '\n\n') });
    }
  }
  for (const move of moves) {
    if (!move || typeof move.id !== 'string' || touched.has(move.id) || typeof move.from !== 'string'
        || typeof move.to !== 'string' || move.from === move.to || typeof move.text !== 'string') {
      S.fail('memory-patch-invalid', 'Each move needs a unique id, distinct from/to documents and text');
    }
    if (!/^## /u.test(move.text.trim()) || sections(move.text.trim()).sections.length !== 1) {
      S.fail('memory-patch-invalid', 'Each moved section contains one routed level-2 section');
    }
    touched.add(move.id);
    const sourceDoc = state.manifest.documents.find(doc => doc.id === move.from);
    const destDoc = state.manifest.documents.find(doc => doc.id === move.to);
    if (!sourceDoc || !destDoc) S.fail('memory-document-required', 'Move requires registered source and destination documents');
    for (const doc of [sourceDoc, destDoc]) {
      if (doc.kind === 'decision' && /^- (?:Status|상태): (?:accepted|deprecated|superseded)\s*$/m.test(sections(sources.get(doc.path) || '').intro)) {
        S.fail('memory-patch-invalid', 'Preserve accepted ADR bodies; create a superseding decision.');
      }
      if (!['system-context', 'containers', 'component', 'context'].includes(doc.kind)) {
        S.fail('memory-patch-invalid', 'Move sections only between architecture content documents.');
      }
    }
    const record = corpus.byId.get(move.id);
    const sourcePath = path.relative(project, path.join(directory, sourceDoc.path)).split(path.sep).join('/');
    if (!record || record.path !== sourcePath || move.expected !== receiptFor(record)) {
      S.fail('memory-record-changed', `Read the current record before moving: ${move.id}`);
    }
    if (move.replacement_id && (record.stable !== false || corpus.byId.has(move.replacement_id))) {
      S.fail('memory-patch-invalid', 'Only unannotated sections can receive a new routed ID.');
    }
    documents.add(sourceDoc.id);
    documents.add(destDoc.id);
    const sourceSlot = ensureWorking(sourceDoc);
    const destSlot = ensureWorking(destDoc);
    sourceSlot.replacements.push({ start: record.start, end: record.end, text: '' });
    destSlot.additions.push(move.text.trim());
  }
  const entries = [];
  for (const { document, before, replacements, additions } of working.values()) {
    let after = before || '';
    let boundary = after.length;
    for (const { start, end, text } of replacements.sort((a, b) => b.start - a.start || b.end - a.end)) {
      if (end > boundary) S.fail('memory-patch-invalid', 'Document edits must not overlap');
      after = after.slice(0, start) + text + after.slice(end);
      boundary = start;
    }
    if (additions.length) after = [after.trimEnd(), ...additions].filter(Boolean).join('\n\n') + '\n';
    if (Buffer.byteLength(after) > 2 * 1024 * 1024) S.fail('memory-file-invalid', 'Document exceeds 2 MiB');
    sources.set(document.path, after);
    entries.push({ path: document.path, before: S.hash(before), after });
  }
  const next = recordsFromSources(state, new Map([...sources].map(([file, body]) => [file, body ?? ''])));
  for (const item of patches) for (const edit of item.edits) {
    if (edit.replacement_id && (corpus.byId.get(edit.id)?.stable !== false || corpus.byId.has(edit.replacement_id))) S.fail('memory-patch-invalid', 'Only unannotated sections can receive a new routed ID.');
    if (edit.text === null ? next.byId.has(edit.id) : next.byId.get(edit.replacement_id || edit.id)?.text !== edit.text.trim()) S.fail('memory-patch-invalid', `Replacement must retain its routed ID: ${edit.id}`);
  }
  for (const move of moves) {
    const finalId = move.replacement_id || move.id;
    const destDoc = state.manifest.documents.find(doc => doc.id === move.to);
    const destPath = path.relative(project, path.join(directory, destDoc.path)).split(path.sep).join('/');
    const moved = next.byId.get(finalId);
    if (!moved || moved.path !== destPath || moved.text !== move.text.trim()) {
      S.fail('memory-patch-invalid', `Move must place the routed ID exactly once at the destination: ${move.id}`);
    }
  }
  return { entries, documents: [...documents], ids: [...touched] };
}

function patch(project, options, payload) {
  const directory = S.architectureRoot(project);
  if (!fs.existsSync(path.join(directory, MANIFEST))) S.fail('memory-disabled', 'Memory is not connected');
  return S.exclusive(directory, () => {
    const pending = S.jsonFile(S.safePath(directory, `${S.WORK}/state.json`), 128 * 1024 * 1024);
    if (pending && pending.phase !== 'applied') S.fail('memory-work-pending', 'Patch the operation draft while init/update is pending');
    if (S.jsonFile(S.safePath(directory, JOURNAL), JOURNAL_LIMIT)) publish(directory, []);
    const state = loadArchitecture({ root: project }, { allowDisabled: true });
    if (!state.manifest.managed) S.fail('memory-disabled', 'Memory is disabled');
    const manifestBefore = S.textFile(S.safePath(directory, MANIFEST), 256 * 1024);
    const sources = new Map(state.manifest.documents.map(doc => [doc.path, readArchitectureDocument(state, doc.id).content]));
    const prepared = preparePatch(state, sources, options, payload);
    const changed = publish(directory, [
      ...prepared.entries,
      { path: MANIFEST, before: S.hash(manifestBefore), after: JSON.stringify(state.manifest, null, 2) + '\n' },
    ]);
    return { status: changed ? 'updated' : 'no-op', documents: prepared.documents, ids: prepared.ids };
  });
}
function main() {
  try {
    const [command, ...args] = process.argv.slice(2);
    const options = {};
    for (let i = 0; i < args.length; i += 2) {
      const key = args[i].replace(/^--/, '');
      if (!args[i].startsWith('--') || !['project-root', 'document', 'path', 'kind', 'language'].includes(key) || Object.hasOwn(options, key) || !args[i + 1]) S.fail('memory-argument-invalid', 'Supply each supported option once');
      options[key] = args[i + 1];
    }
    const project = fs.realpathSync(options['project-root']);
    const result = command === 'ensure' ? ensureMemory(project, options) : command === 'patch'
      ? patch(project, options, JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(0)))) : S.fail('memory-command-invalid', 'Use ensure or patch');
    process.stdout.write(JSON.stringify(result) + '\n');
  } catch (error) { process.stderr.write(JSON.stringify({ error: { code: error.code || 'memory-record-failed', message: error.message } }) + '\n'); process.exitCode = 1; }
}
if (require.main === module) main();
module.exports = { ensureMemory, patch, preparePatch, publish };
