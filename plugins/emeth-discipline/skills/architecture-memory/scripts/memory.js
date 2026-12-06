#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { loadArchitecture, readArchitectureDocument } = require('../../../dashboard/architecture.js');
const { hash } = require('./storage.js');

const MAX_CORPUS_BYTES = 32 * 1024 * 1024;
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const STATE = /^\*\*(confirmed|inferred|proposed|unknown)\/(current|planned|historical)\*\*(?:\r?\n|$)/;

function fail(code, message) {
  throw Object.assign(new Error(message), { code });
}

function normalizePath(value) {
  if (typeof value !== 'string' || !value.trim() || /[\0:*?]/.test(value)) return null;
  const normalized = value.replace(/\\/g, '/').replace(/\/$/, '');
  if (normalized.startsWith('/') || normalized.split('/').some((part) => !part || part === '.' || part === '..')) return null;
  return normalized;
}

// Only level 1/2 headings split records. Nested explanations and fenced examples stay together.
function sections(source) {
  const lines = source.split('\n');
  const starts = [];
  let offset = 0;
  let fence = null;
  for (let index = 0; index < lines.length; index += 1) {
    const start = offset;
    offset += lines[index].length + 1;
    const line = lines[index].replace(/\r$/, '');
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = null;
      continue;
    }
    if (marker) { fence = marker[1]; continue; }
    if (/^#{1,2} /.test(line) && (index > 0 || !line.startsWith('# '))) starts.push({ line: index + 1, start });
  }
  if (!starts.length) return { intro: '', sections: [{ line: 1, start: 0, end: source.length, text: source.trim() }] };
  return {
    intro: source.slice(0, starts[0].start).trim(),
    sections: starts.map(({ line, start }, index) => {
      const end = starts[index + 1]?.start ?? source.length;
      return { line, start, end, text: source.slice(start, end).trim() };
    }),
  };
}

function routing(text, location) {
  const markers = [...text.matchAll(/<!-- am: ([\s\S]*?) -->/g)];
  if (!markers.length) {
    if (text.includes('<!-- am:')) fail('memory-metadata-invalid', `${location}: unterminated am metadata`);
    return null;
  }
  if (markers.length !== 1 || (text.match(/<!-- am:/g) || []).length !== 1) fail('memory-metadata-invalid', `${location}: one complete am record per section required`);
  const header = text.replace(/^#{1,2} [^\n]*(?:\n|$)/, '').trimStart();
  if (!header.startsWith(markers[0][0])) fail('memory-metadata-invalid', `${location}: am metadata must directly follow the section heading`);
  let value;
  try { value = JSON.parse(markers[0][1]); } catch { fail('memory-metadata-invalid', `${location}: invalid am JSON`); }
  if (!value || Array.isArray(value) || typeof value !== 'object' || typeof value.id !== 'string' || !ID.test(value.id)
      || Object.keys(value).some((key) => !['id', 'paths', 'terms', 'links', 'always'].includes(key))
      || (value.always !== undefined && typeof value.always !== 'boolean')) {
    fail('memory-metadata-invalid', `${location}: invalid am fields`);
  }
  for (const key of ['paths', 'terms', 'links']) {
    if (value[key] !== undefined && (!Array.isArray(value[key])
        || value[key].some((item) => typeof item !== 'string' || !item.trim()))) {
      fail('memory-metadata-invalid', `${location}: invalid ${key}`);
    }
  }
  if ((value.paths || []).some((item) => normalizePath(item) !== item)
      || (value.links || []).some((item) => !ID.test(item))) {
    fail('memory-metadata-invalid', `${location}: invalid path or linked ID`);
  }
  return value;
}

function outsideFences(source) {
  let fence = null;
  return source.split('\n').map((line) => {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = null;
      return '';
    }
    if (marker) { fence = marker[1]; return ''; }
    return line;
  }).join('\n');
}

function loadRecords(projectRoot) {
  const root = path.normalize(fs.realpathSync(projectRoot));
  const state = loadArchitecture({ root });
  const sources = new Map(state.manifest.documents.map((document) => [document.path, readArchitectureDocument(state, document.id).content]));
  return recordsFromSources(state, sources);
}

function recordsFromSources(state, sources) {
  const root = state.projectRoot;
  const records = [];
  const digest = createHash('sha256').update(JSON.stringify(state.manifest));
  let sourceBytes = 0;
  for (const document of state.manifest.documents) {
    const source = sources.get(document.path);
    if (typeof source !== 'string') fail('memory-document-missing', `Missing document: ${document.path}`);
    sourceBytes += Buffer.byteLength(source);
    if (sourceBytes > MAX_CORPUS_BYTES) fail('memory-corpus-limit', 'Registered Markdown exceeds 32 MiB; narrow the registered collection.');
    digest.update(document.path).update('\0').update(source);
    const parsed = sections(source);
    const preamble = outsideFences(parsed.intro);
    const decision = document.kind === 'decision' ? {
      status: preamble.match(/^- (?:Status|상태): (accepted|proposed|deprecated|superseded)[ \t]*\r?$/m)?.[1] || 'unknown',
      superseded_by: preamble.match(/^- (?:Superseded by|대체한 결정|후속 결정): ([A-Za-z0-9][A-Za-z0-9._-]{0,127})[ \t]*\r?$/m)?.[1] || null,
    } : null;
    // A shared preamble is included with every selected section; put routing on sections, not the preamble.
    if (preamble.includes('<!-- am:')) fail('memory-metadata-invalid', `${document.path}: move am metadata under a level-2 heading`);
    for (const section of parsed.sections) {
      const visible = outsideFences(section.text);
      const meta = routing(visible, `${document.path}:${section.line}`);
      const header = visible.replace(/^#{1,2} [^\n]*(?:\n|$)/, '').trimStart()
        .replace(/^<!-- am: [\s\S]*? -->\s*/, '');
      const status = header.match(STATE);
      records.push({
        id: meta?.id || `${document.id}@${section.line}`,
        document: document.id,
        stable: Boolean(meta),
        path: path.relative(root, path.join(state.architectureRoot, document.path)).split(path.sep).join('/'),
        line: section.line,
        start: section.start,
        end: section.end,
        title: section.text.match(/^#{1,2} (.+)/m)?.[1]?.trim() || document.id,
        kind: document.kind,
        ...(decision ? { decision: { ...decision } } : {}),
        confidence: status?.[1] || 'unclassified',
        lifecycle: status?.[2] || (document.kind === 'decision' ? 'historical' : 'unclassified'),
        paths: meta?.paths || [],
        terms: meta?.terms || [],
        links: meta?.links || [],
        always: meta?.always || false,
        intro: parsed.intro,
        text: section.text,
      });
    }
  }
  const byId = new Map();
  const byDocument = new Map();
  for (const record of records) {
    if (byId.has(record.id)) fail('memory-id-duplicate', `Duplicate memory ID: ${record.id}`);
    byId.set(record.id, record);
    if (!byDocument.has(record.document)) byDocument.set(record.document, []);
    byDocument.get(record.document).push(record.id);
  }
  for (const record of records) {
    if (record.decision) {
      const successor = record.decision.superseded_by;
      record.decision.superseded_by = successor && successor !== 'none'
        ? { document: successor, ids: byDocument.get(successor) || [] } : null;
    }
    for (const link of record.links) {
      if (!byId.has(link)) fail('memory-link-missing', `${record.id}: missing required record ${link}`);
    }
  }
  return { records, byId, revision: digest.digest('hex'), sourceBytes, state, sources };
}

function safeDecode(value) {
  try { return decodeURIComponent(value); } catch { return value; }
}

function headingAnchors(source) {
  const anchors = new Set();
  for (const line of outsideFences(source).split('\n')) {
    const heading = /^ {0,3}#{1,6}\s+(.+)$/.exec(line.replace(/\r$/, ''));
    if (!heading) continue;
    const headingTitle = heading[1]
      .replace(/\s+#+\s*$/, '')
      .trim()
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
    const base = headingTitle.toLowerCase().replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '').replace(/ /g, '-');
    let slug = base;
    for (let suffix = 1; anchors.has(slug); suffix += 1) slug = `${base}-${suffix}`;
    anchors.add(slug);
  }
  return anchors;
}

function addAncestors(set, relPath) {
  let current = relPath;
  while (current && current !== '.') {
    set.add(current);
    const slash = current.lastIndexOf('/');
    current = slash > 0 ? current.slice(0, slash) : '';
  }
}

function checkWarnings(corpus, options = {}) {
  const { state } = corpus;
  const projectRoot = path.resolve(state.projectRoot);
  const archRoot = path.resolve(state.architectureRoot);
  const sources = corpus.sources || new Map();
  const anchorsByArchPath = new Map();
  for (const [docPath, text] of sources) anchorsByArchPath.set(docPath, headingAnchors(text || ''));

  let inventorySet = null;
  let dirSet = null;
  if (options.inventory) {
    inventorySet = new Set(options.inventory);
    dirSet = new Set();
    for (const item of inventorySet) {
      const slash = item.lastIndexOf('/');
      if (slash > 0) addAncestors(dirSet, item.slice(0, slash));
    }
    const archRel = path.relative(projectRoot, archRoot).split(path.sep).join('/');
    if (archRel && !archRel.startsWith('..') && !path.isAbsolute(archRel)) {
      addAncestors(dirSet, archRel);
      const manifestRel = `${archRel}/.architecture-memory/manifest.json`;
      inventorySet.add(manifestRel);
      addAncestors(dirSet, `${archRel}/.architecture-memory`);
      for (const doc of state.manifest.documents) {
        const docRepoRel = `${archRel}/${doc.path}`;
        inventorySet.add(docRepoRel);
        const slash = docRepoRel.lastIndexOf('/');
        if (slash > 0) addAncestors(dirSet, docRepoRel.slice(0, slash));
      }
    }
  }

  const externalAnchors = new Map();
  const warnings = [];
  const seen = new Set();
  function push(warning) {
    const key = JSON.stringify(warning);
    if (!seen.has(key)) { seen.add(key); warnings.push(warning); }
  }

  function insideDir(baseDir, candidate) {
    const rel = path.relative(baseDir, candidate);
    return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
  }

  function readExternalAnchors(destFullPath, repoRel) {
    const cacheKey = repoRel ?? destFullPath;
    if (externalAnchors.has(cacheKey)) return externalAnchors.get(cacheKey);
    let text = null;
    if (repoRel && options.readProjectFile) {
      text = options.readProjectFile(repoRel);
    } else {
      try {
        const realPath = fs.realpathSync(destFullPath);
        if ((insideDir(projectRoot, realPath) || insideDir(archRoot, realPath)) && fs.statSync(realPath).isFile()) {
          text = fs.readFileSync(realPath, 'utf8');
        }
      } catch { text = null; }
    }
    const result = typeof text === 'string' ? headingAnchors(text) : null;
    externalAnchors.set(cacheKey, result);
    return result;
  }

  for (const doc of state.manifest.documents) {
    const source = sources.get(doc.path) || '';
    const docFullPath = path.resolve(archRoot, ...doc.path.split('/'));
    const docRelPath = path.relative(projectRoot, docFullPath).split(path.sep).join('/');
    const stripped = outsideFences(source).replace(/`+[^`\r\n]*`+/g, '');
    for (const match of stripped.matchAll(/(?<!!)\[[^\]]*\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g)) {
      const target = match[1];
      if (target.includes('://') || target.startsWith('mailto:') || target.includes('<') || target.includes('>')) continue;
      const hashIdx = target.indexOf('#');
      const rawFile = (hashIdx >= 0 ? target.slice(0, hashIdx) : target).split('?')[0];
      const rawFragment = hashIdx >= 0 ? target.slice(hashIdx + 1) : '';
      const filePart = safeDecode(rawFile);
      const fragment = safeDecode(rawFragment).toLowerCase();
      const destFullPath = filePart ? path.resolve(path.dirname(docFullPath), filePart) : docFullPath;

      if (!insideDir(projectRoot, destFullPath) && !insideDir(archRoot, destFullPath)) continue;
      if (insideDir(archRoot, destFullPath)) {
        const destArchRel = path.relative(archRoot, destFullPath).split(path.sep).join('/');
        if (sources.has(destArchRel)) {
          if (fragment && !anchorsByArchPath.get(destArchRel)?.has(fragment)) {
            push({ code: 'broken-anchor', document: doc.id, path: docRelPath, target });
          }
          continue;
        }
      }

      if (inventorySet && insideDir(projectRoot, destFullPath)) {
        const repoRel = path.relative(projectRoot, destFullPath).split(path.sep).join('/');
        const exists = !repoRel || inventorySet.has(repoRel) || dirSet.has(repoRel);
        if (!exists) {
          push({ code: 'broken-link', document: doc.id, path: docRelPath, target });
        } else if (fragment && repoRel.toLowerCase().endsWith('.md') && inventorySet.has(repoRel)) {
          const anchors = readExternalAnchors(destFullPath, repoRel);
          if (anchors && !anchors.has(fragment)) {
            push({ code: 'broken-anchor', document: doc.id, path: docRelPath, target });
          }
        }
        continue;
      }

      if (!fs.existsSync(destFullPath)) {
        push({ code: 'broken-link', document: doc.id, path: docRelPath, target });
      } else if (fragment && destFullPath.toLowerCase().endsWith('.md')) {
        const anchors = readExternalAnchors(destFullPath, null);
        if (anchors && !anchors.has(fragment)) {
          push({ code: 'broken-anchor', document: doc.id, path: docRelPath, target });
        }
      }
    }
  }

  for (const record of corpus.records) {
    if (record.lifecycle !== 'current') continue;
    for (const scope of record.paths) {
      const exists = inventorySet
        ? (inventorySet.has(scope) || dirSet.has(scope))
        : fs.existsSync(path.resolve(projectRoot, ...scope.split('/')));
      if (!exists) {
        push({ code: 'missing-path', id: record.id, document: record.document, path: record.path, scope });
      }
    }
  }

  return warnings;
}

function pointer(record) {
  return {
    id: record.id, path: record.path, line: record.line, title: record.title,
    document: record.document, kind: record.kind,
    ...(record.decision ? { decision: record.decision } : {}),
    confidence: record.confidence, lifecycle: record.lifecycle, stable: record.stable,
  };
}

function folded(text) { return text.normalize('NFKC').toLowerCase(); }
function overlaps(left, right) {
  return left === right || left.startsWith(`${right}/`) || right.startsWith(`${left}/`);
}
function queryPaths(options) {
  return (options.paths || []).map(item => {
    const normalized = normalizePath(item);
    if (!normalized) fail('memory-query-path-invalid', `Expected repository-relative path: ${item}`);
    return normalized;
  });
}

function search(corpus, options = {}) {
  const query = folded(options.query || '');
  const terms = [...new Set(query.match(/[\p{L}\p{N}_.-]+/gu) || [])];
  const paths = queryPaths(options);
  if (!terms.length && !paths.length) fail('memory-query-required', 'Use --query or --path.');
  const ranked = [];
  for (const record of corpus.records) {
    if (!options.history && (record.lifecycle === 'historical' || ['decision', 'decision-index'].includes(record.kind))) continue;
    const reasons = [];
    let score = 0;
    if (paths.some((item) => record.paths.some((scope) => overlaps(item, scope)))) {
      score += 100; reasons.push('path');
    }
    const title = folded(record.title);
    const aliases = folded(record.terms.join(' '));
    const body = folded(record.text);
    for (const term of terms) {
      if (title.includes(term)) score += 12;
      if (aliases.includes(term)) score += 16;
      if (body.includes(term)) score += 1;
    }
    if (query && aliases.includes(query)) score += 20;
    if (score) ranked.push({ record, score, reasons });
  }
  ranked.sort((a, b) => Number(b.reasons.includes('path')) - Number(a.reasons.includes('path'))
    || b.score - a.score || a.record.path.localeCompare(b.record.path) || a.record.line - b.record.line);
  const offset = options.offset ?? 0;
  const limit = options.limit ?? 5;
  const maxChars = options.maxChars ?? 6000;
  const result = {
    revision: corpus.revision, total: ranked.length, offset, next_offset: null,
    global_count: corpus.records.filter((record) => record.always && record.lifecycle !== 'historical').length,
    matches: [],
  };
  for (const entry of ranked.slice(offset, offset + limit)) {
    const match = { ...pointer(entry.record), matched_by: entry.reasons.length ? entry.reasons : ['text'] };
    result.matches.push(match);
    result.next_offset = offset + result.matches.length < ranked.length ? offset + result.matches.length : null;
    if (JSON.stringify(result).length > maxChars) { result.matches.pop(); break; }
  }
  result.next_offset = offset + result.matches.length < ranked.length ? offset + result.matches.length : null;
  if (offset < ranked.length && !result.matches.length) fail('memory-output-budget', 'Increase --max-chars to fit a candidate pointer.');
  return result;
}

function receiptFor(record) {
  return `${record.id}=${hash(JSON.stringify([record.document, record.kind, record.path, record.text, record.intro, record.links, record.confidence, record.lifecycle, record.decision]))}`;
}

function selectedRecords(corpus, ids) {
  const selected = new Map();
  function include(id) {
    const pending = [id];
    while (pending.length) {
      const next = pending.pop();
      if (selected.has(next)) continue;
      const record = corpus.byId.get(next);
      if (!record) fail('memory-id-not-found', `Unknown memory ID: ${next}`);
      selected.set(next, record);
      pending.push(...record.links.toReversed());
    }
  }
  for (const record of corpus.records) if (record.always && record.lifecycle !== 'historical') include(record.id);
  for (const id of ids) if (id !== '@global') include(id);
  return [...selected.values()];
}

function inspect(corpus, options = {}) {
  if (options.revision && options.revision !== corpus.revision) fail('memory-changed', 'Memory changed; restart inspection.');
  for (const id of options.ids || []) if (!corpus.byId.has(id)) fail('memory-id-not-found', `Unknown memory ID: ${id}`);
  const paths = queryPaths(options);
  const incoming = new Map(corpus.records.map(record => [record.id, []]));
  for (const record of corpus.records) for (const id of new Set(record.links)) incoming.get(id).push(record.id);
  const candidates = corpus.records.filter(record =>
    (!options.ids?.length || options.ids.includes(record.id))
    && (!paths.length || record.paths.some(scope => paths.some(item => overlaps(item, scope)))));
  const rows = candidates.map(record => {
    const selected = selectedRecords(corpus, [record.id]);
    const preambles = new Map(selected.map(item => [item.path, item.intro]));
    return {
      ...pointer(record),
      section_chars: record.text.length, preamble_chars: record.intro.length,
      read_chars: selected.reduce((size, item) => size + item.text.length, 0)
        + [...preambles.values()].reduce((size, text) => size + text.length, 0),
      required_count: selected.filter(item => item.id !== record.id).length,
      required_by: incoming.get(record.id),
    };
  }).sort((a, b) => b.read_chars - a.read_chars || a.id.localeCompare(b.id));
  const offset = options.offset ?? 0;
  const result = { revision: corpus.revision, total: rows.length, offset, next_offset: null,
    global_count: corpus.records.filter(record => record.always && record.lifecycle !== 'historical').length,
    sections: [] };
  for (const row of rows.slice(offset, offset + (options.limit ?? 5))) {
    result.sections.push(row);
    // Leave room for next_offset without silently truncating a dependency list.
    if (JSON.stringify(result).length + 20 > (options.maxChars ?? 6000)) { result.sections.pop(); break; }
  }
  result.next_offset = offset + result.sections.length < rows.length ? offset + result.sections.length : null;
  if (offset < rows.length && !result.sections.length) fail('memory-output-budget', 'Increase --max-chars to fit an inspection row and its incoming links.');
  return result;
}

function read(corpus, options = {}) {
  if (options.revision && options.revision !== corpus.revision) fail('memory-changed', 'Memory changed after search; search again before using its IDs.');
  if (!options.ids?.length) fail('memory-id-required', 'Use --id from search, or --id @global to read only shared constraints.');
  const seen = new Set(options.seen || []);
  const records = selectedRecords(corpus, options.ids);
  const cursorPrefix = `${corpus.revision}:${hash(JSON.stringify([options.ids, [...seen].sort()])).slice(0, 16)}:`;
  let start = 0;
  if (options.cursor !== undefined) {
    if (typeof options.cursor !== 'string' || !options.cursor.startsWith(cursorPrefix)) fail('memory-cursor-stale', 'The memory or selection changed; restart this read from the current selection.');
    const position = options.cursor.slice(cursorPrefix.length);
    if (!/^\d+$/.test(position) || Number(position) >= records.length) fail('memory-cursor-invalid', 'Invalid read continuation.');
    start = Number(position);
  }
  const result = { revision: corpus.revision, complete: true, next_cursor: null, documents: [], reused: 0, omitted_count: 0, omitted: [] };
  const maxChars = options.maxChars ?? 12000;
  const omitted = [];
  for (let index = start; index < records.length; index++) {
    const record = records[index];
    const receipt = receiptFor(record);
    if (seen.has(receipt)) { result.reused += 1; continue; }
    let document = result.documents.find((item) => item.path === record.path);
    const addedDocument = !document;
    if (!document) {
      document = { id: record.document, kind: record.kind,
        ...(record.decision ? { decision: record.decision } : {}),
        path: record.path, intro: record.intro, sections: [] };
      result.documents.push(document);
    }
    document.sections.push({ id: record.id, receipt, line: record.line, confidence: record.confidence, lifecycle: record.lifecycle, text: record.text });
    // Reserve space for a bounded omission report instead of cutting a condition or exception.
    if (JSON.stringify(result).length + 1200 > maxChars) {
      document.sections.pop();
      if (addedDocument) result.documents.pop();
      result.next_cursor = `${cursorPrefix}${index}`;
      for (const remaining of records.slice(index)) {
        const receipt = receiptFor(remaining);
        if (!seen.has(receipt)) omitted.push({ id: remaining.id, path: remaining.path, line: remaining.line, chars: remaining.intro.length + remaining.text.length });
      }
      break;
    }
  }
  result.complete = omitted.length === 0;
  result.omitted_count = omitted.length;
  for (const item of omitted.slice(0, 5)) {
    result.omitted.push(item);
    if (JSON.stringify(result).length > maxChars) { result.omitted.pop(); break; }
  }
  if (JSON.stringify(result).length > maxChars) fail('memory-output-budget', 'Increase --max-chars to fit the response envelope.');
  return result;
}

function lookup(corpus, options) {
  const topics = [...new Set(options.topics || [])];
  if (!topics.length) fail('memory-query-required', 'Use --topic TEXT.');
  const ids = new Set();
  const unmatched = [];
  for (const topic of topics) {
    const matches = search(corpus, { query: topic, history: options.history, limit: options.limit ?? 1 }).matches;
    if (!matches.length) unmatched.push(topic);
    for (const match of matches) ids.add(match.id);
  }
  const maxChars = options.maxChars ?? 12000;
  const details = read(corpus, { ...options, ids: ids.size ? [...ids] : ['@global'],
    maxChars: maxChars - JSON.stringify({ unmatched }).length });
  return { ...details, unmatched };
}

function parseArgs(argv) {
  const [command, ...args] = argv;
  const options = { paths: [], ids: [], seen: [] };
  const names = { '--project-root': 'projectRoot', '--query': 'query', '--topic': 'topics', '--path': 'paths', '--id': 'ids', '--seen': 'seen', '--cursor': 'cursor', '--revision': 'revision', '--limit': 'limit', '--offset': 'offset', '--max-chars': 'maxChars' };
  const allowed = {
    search: new Set(['projectRoot', 'query', 'paths', 'limit', 'offset', 'maxChars']),
    lookup: new Set(['projectRoot', 'topics', 'limit', 'seen', 'cursor', 'revision', 'maxChars']),
    inspect: new Set(['projectRoot', 'ids', 'paths', 'revision', 'limit', 'offset', 'maxChars']),
    read: new Set(['projectRoot', 'ids', 'seen', 'cursor', 'revision', 'maxChars']),
    check: new Set(['projectRoot']),
  };
  if (!allowed[command]) fail('memory-command-invalid', 'Usage: memory.js search|read|lookup|inspect|check --project-root DIR [--query TEXT] [--topic TEXT] [--path PATH] [--id ID]');
  const seen = new Set();
  for (let index = 0; index < args.length; index += 1) {
    const flag = args[index];
    if (flag === '--history' && ['search', 'lookup'].includes(command) && !seen.has(flag)) {
      options.history = true; seen.add(flag); continue;
    }
    const name = names[flag];
    if (!name || !allowed[command].has(name)) fail('memory-argument-invalid', `Unknown option: ${flag}`);
    const value = args[++index];
    if (value === undefined || value.startsWith('--')) fail('memory-argument-invalid', `Missing value: ${flag}`);
    if (name === 'topics') { (options.topics ??= []).push(value); continue; }
    if (['paths', 'ids', 'seen'].includes(name)) { options[name].push(value); continue; }
    if (seen.has(flag)) fail('memory-argument-invalid', `Duplicate option: ${flag}`);
    seen.add(flag);
    if (['limit', 'offset', 'maxChars'].includes(name)) {
      const min = name === 'offset' ? 0 : name === 'limit' ? 1 : 1500;
      const max = name === 'limit' ? 50 : name === 'maxChars' ? 32000 : 1000000;
      if (!/^\d+$/.test(value) || Number(value) < min || Number(value) > max) fail('memory-argument-invalid', `${flag} must be an integer from ${min} to ${max}`);
      options[name] = Number(value);
    } else options[name] = value;
  }
  if (!options.projectRoot?.trim()) fail('memory-project-required', 'Use --project-root DIR.');
  return { command, options };
}

function main(argv = process.argv.slice(2)) {
  try {
    const { command, options } = parseArgs(argv);
    const corpus = loadRecords(options.projectRoot);
    const result = command === 'search' ? search(corpus, options) : command === 'read' ? read(corpus, options)
      : command === 'lookup' ? lookup(corpus, options) : command === 'inspect' ? inspect(corpus, options) : {
      valid: true, documents: corpus.state.manifest.documents.length, records: corpus.records.length,
      source_bytes: corpus.sourceBytes, revision: corpus.revision, warnings: checkWarnings(corpus),
    };
    process.stdout.write(`${JSON.stringify(result)}\n`);
  } catch (error) {
    process.stderr.write(`${JSON.stringify({ error: { code: error.code || 'memory-unavailable', message: error.message } })}\n`);
    process.exitCode = 1;
  }
}

if (require.main === module) main();
module.exports = { loadRecords, recordsFromSources, sections, search, read, inspect, checkWarnings, headingAnchors, receiptFor, parseArgs, MAX_CORPUS_BYTES };
