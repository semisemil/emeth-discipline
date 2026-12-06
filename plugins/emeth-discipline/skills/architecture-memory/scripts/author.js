#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID, createHash } = require('node:crypto');
const S = require('./storage.js');
const W = require('./workflow.js');
const R = require('./record.js');
const M = require('./memory.js');
const { parseManifest } = require('../../../dashboard/architecture.js');

const TITLES = {
  en: { index: 'Architecture', 'system-context': 'System context', containers: 'Containers', context: 'Project context',
    'decision-index': 'Architecture decisions', 'component-index': 'Components', decision: 'Decision record', container: 'Container', reason: 'Responsibility boundary' },
  ko: { index: '아키텍처', 'system-context': '시스템 맥락', containers: '컨테이너', context: '프로젝트 맥락',
    'decision-index': '아키텍처 결정', 'component-index': '컴포넌트', decision: '결정 기록', container: '컨테이너', reason: '책임 경계' },
};
function object(value) { return value && typeof value === 'object' && !Array.isArray(value); }
function invalid(message) { S.fail('memory-author-invalid', message); }
function title(value) {
  if (typeof value !== 'string' || !value.trim() || /[\r\n\x00-\x1f]/.test(value)) invalid('Use a nonempty single-line title.');
  return value.trim();
}
function body(value) {
  if (typeof value !== 'string' || !value.trim()) invalid('Supply nonempty Markdown body.');
  return value.trim();
}
function slug(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,80}$/.test(value)) {
    invalid('Use a single-segment slug with letters, digits, hyphens or underscores.');
  }
  return value;
}
function sectionBody(text) {
  return text
    .replace(/^#{1,2} [^\r\n]*(?:\r?\n|$)/, '')
    .replace(/^(?:[ \t]*\r?\n)*/, '')
    .replace(/^<!-- am: [\s\S]*? -->(?:\r?\n|$)/, '')
    .replace(/^(?:[ \t]*\r?\n)*/, '')
    .replace(/^\*\*(?:confirmed|inferred|proposed|unknown)\/(?:current|planned|historical)\*\*(?:\r?\n|$)/, '')
    .replace(/^(?:[ \t]*\r?\n)+|(?:\r?\n[ \t]*)+$/g, '');
}
function label(value) { return value.replace(/[\\[\]|]/g, '\\$&'); }
function link(from, to, text) { return `[${label(text)}](${path.posix.relative(path.posix.dirname(from), to)})`; }
function fresh(prefix) { return `${prefix}-${randomUUID()}`; }
function corpus(state, sources) {
  return M.recordsFromSources(state, new Map([...sources].map(([file, text]) => [file, text ?? ''])));
}

// Plans contain the same patches used by ordinary recording. Both publication paths
// validate the complete plan before writing any document.
function plan(state, sources, command, input) {
  if (!object(input)) invalid('Supply a JSON object.');
  const initial = corpus(state, sources);
  const language = state.manifest.language.split('-')[0];
  const words = TITLES[language] || TITLES.en;
  const documents = [...state.manifest.documents];
  const patches = new Map();
  const moves = [];
  const result = { documents: [], ids: [] };
  function owner(record) {
    return documents.find(doc => path.relative(state.projectRoot, path.join(state.architectureRoot, doc.path)).split(path.sep).join('/') === record.path);
  }
  function select(selector) {
    const exact = documents.find(doc => doc.id === selector);
    if (exact) return exact;
    const matches = documents.filter(doc => doc.kind === selector);
    if (matches.length !== 1) invalid(`Select a unique document ID or kind: ${selector}`);
    return matches[0];
  }
  function patchFor(doc) {
    if (!patches.has(doc.id)) patches.set(doc.id, { document: doc.id, path: doc.path, kind: doc.kind, edits: [] });
    return patches.get(doc.id);
  }
  function introduction(doc, text) {
    const before = sources.get(doc.path) ?? null;
    const parsed = M.sections(before || '');
    const intro = before === null ? null : parsed.intro || (parsed.sections.length === 1 && !/^## /u.test(parsed.sections[0].text) ? before.trim() : '');
    patchFor(doc).intro = { before: intro, after: text.trim() };
  }
  function create(kind, heading, file, id) {
    id ||= fresh(kind);
    file ||= `${kind}/${id}.md`;
    if (documents.some(doc => doc.id.toLowerCase() === id.toLowerCase() || doc.path.toLowerCase() === file.toLowerCase())) invalid(`Document already exists: ${file}`);
    if (fs.existsSync(S.safePath(state.architectureRoot, file))) S.fail('memory-target-exists', `Preserve unregistered file: ${file}`);
    const doc = { id, kind, path: file };
    documents.push(doc);
    introduction(doc, `# ${title(heading)}`);
    result.documents.push({ id, kind, path: file });
    return doc;
  }
  function ensure(kind) {
    const fixed = W.BASE.find(([, value]) => value === kind);
    if (fixed) {
      const canonical = documents.find(doc => doc.id === fixed[0]);
      if (canonical) {
        if (sources.get(canonical.path) === null) introduction(canonical, `# ${words[kind] || kind}`);
        return canonical;
      }
    }
    const matches = documents.filter(doc => doc.kind === kind);
    if (matches.length > 1) invalid(`Multiple ${kind} documents; select a canonical index first.`);
    if (matches.length) {
      const doc = matches[0];
      if (sources.get(doc.path) === null) introduction(doc, `# ${words[kind] || kind}`);
      return doc;
    }
    return create(kind, words[kind] || kind, fixed?.[2] || 'components/README.md', fixed?.[0] || 'component-index');
  }
  function editable(doc) {
    if (doc.kind === 'decision' && /^- (?:Status|상태): (?:accepted|deprecated|superseded)\s*$/m.test(M.sections(sources.get(doc.path) || '').intro)) invalid('Preserve accepted ADR bodies; create a superseding decision.');
  }
  function section(doc, value, extra = '', allocatedId, { allowMove = false } = {}) {
    if (!object(value)) invalid('Each section must be an object.');
    const old = value.id ? initial.byId.get(value.id) : null;
    const sourceDoc = old ? owner(old) : null;
    const moving = Boolean(old && sourceDoc && sourceDoc.id !== doc.id);
    if (moving) {
      if (!allowMove) S.fail('memory-record-changed', `Read the current section before editing: ${value.id}`);
      editable(sourceDoc);
      editable(doc);
      if (['decision', 'decision-index', 'index', 'component-index'].includes(sourceDoc.kind)
          || ['decision', 'decision-index', 'index', 'component-index'].includes(doc.kind)) {
        invalid('Move sections only between system-context, containers, component and context documents.');
      }
    } else {
      editable(doc);
    }
    if (value.id && (!old || !sourceDoc || (!allowMove && sourceDoc.id !== doc.id) || value.expected !== M.receiptFor(old))) {
      S.fail('memory-record-changed', `Read the current section before editing: ${value.id}`);
    }
    if (old && !/^## /u.test(old.text)) invalid('Add a section beneath the document preamble instead of replacing it.');
    const id = old?.stable ? old.id : allocatedId || fresh('AM');
    const metadata = { id };
    for (const key of ['paths', 'terms', 'links', 'always']) {
      const v = value[key] ?? old?.[key];
      if (v !== undefined && (key === 'always' ? typeof v !== 'boolean' : !Array.isArray(v) || v.some(item => typeof item !== 'string'))) invalid(`Invalid ${key}.`);
      if (v !== undefined && (key === 'always' ? v : v.length)) metadata[key] = v;
    }
    if (!['confirmed', 'inferred', 'proposed', 'unknown'].includes(value.confidence)
        || !['current', 'planned', 'historical'].includes(value.lifecycle)) invalid('Supply confidence and lifecycle for each section.');
    const preserveText = (moving || extra) && old?.stable && value.body === undefined &&
      ['title', 'paths', 'terms', 'links', 'always'].every(key => value[key] === undefined || JSON.stringify(value[key]) === JSON.stringify(old[key]));
    let text;
    if (preserveText) {
      text = old.text.trimEnd() + extra;
    } else {
      const content = old && value.body === undefined && (moving || extra) ? sectionBody(old.text) : body(value.body);
      text = `## ${title(value.title || old?.title)}\n<!-- am: ${JSON.stringify(metadata)} -->\n\n**${value.confidence}/${value.lifecycle}**\n\n${content}${extra}\n`;
    }
    if (moving) {
      moves.push({ id: old.id, ...(old && !old.stable ? { replacement_id: id } : {}), from: sourceDoc.id, to: doc.id, expected: value.expected, text });
    } else {
      patchFor(doc).edits.push({ id: old?.id || id, ...(old && !old.stable ? { replacement_id: id } : {}), expected: old ? value.expected : null, text });
    }
    result.ids.push(id);
    return id;
  }
  function indexEntry(index, doc, heading, details = '') {
    const id = 'AM-index-' + createHash('sha256').update(doc.id).digest('hex').slice(0, 24);
    const old = initial.byId.get(id);
    const target = `](${path.posix.relative(path.posix.dirname(index.path), doc.path)})`;
    if (!old && (sources.get(index.path) || '').includes(target)) {
      if (details) {
        const original = sources.get(index.path);
        const matching = original.split('\n').filter(line => line.includes(target));
        if (matching.length !== 1) invalid(`Ambiguous index entry: ${doc.id}`);
        const line = matching[0];
        const cells = line.split('|');
        const status = cells.map((cell, i) => /^(accepted|proposed|deprecated|superseded)$/.test(cell.trim()) ? i : -1).filter(i => i >= 0);
        let replacement;
        if (status.length === 1) {
          cells[status[0]] = cells[status[0]].replace(/accepted|proposed|deprecated|superseded/, details);
          replacement = cells.join('|');
        } else if (!status.length && !line.trim().startsWith('|')) replacement = line + ` — ${details}`;
        else invalid(`Cannot identify the index status field: ${doc.id}`);
        const parsed = M.sections(original);
        if (parsed.intro.includes(line) || parsed.sections.length === 1 && !/^## /u.test(parsed.sections[0].text)) {
          introduction(index, (parsed.intro || original.trim()).replace(line, replacement));
        } else {
          const record = initial.records.find(record => owner(record)?.id === index.id && record.text.split('\n').includes(line));
          if (!record) invalid(`Cannot identify index section: ${doc.id}`);
          const replacementId = record.stable ? record.id : fresh('AM');
          let text = record.text.replace(line, replacement);
          if (!record.stable) text = text.replace(/^(## [^\n]*\n)/, `$1<!-- am: ${JSON.stringify({ id: replacementId })} -->\n`);
          patchFor(index).edits.push({ id: record.id, expected: M.receiptFor(record), text,
            ...(!record.stable ? { replacement_id: replacementId } : {}) });
        }
      }
      return;
    }
    const text = `## ${title(heading)}\n<!-- am: ${JSON.stringify({ id })} -->\n\n${link(index.path, doc.path, heading)}${details ? ` — ${details}` : ''}\n`;
    const edits = patchFor(index).edits;
    const edit = { id, expected: old ? M.receiptFor(old) : null, text };
    const pending = edits.findIndex(item => item.id === id);
    if (pending < 0) edits.push(edit); else edits[pending] = edit;
  }
  function addSections(doc, values = []) {
    if (!Array.isArray(values)) invalid('sections must be an array.');
    for (const value of values) section(doc, value);
  }
  function decisionNumber() {
    const texts = [...documents.flatMap(doc => [doc.id, doc.path]), ...[...sources.values()].filter(Boolean)];
    const directory = S.safePath(state.architectureRoot, 'decisions');
    if (fs.existsSync(directory)) texts.push(...fs.readdirSync(directory));
    let last = 0;
    for (const text of texts) for (const match of text.matchAll(/ADR-(\d+)/g)) last = Math.max(last, Number(match[1]));
    if (!Number.isSafeInteger(last + 1)) invalid('ADR sequence exhausted.');
    return 'ADR-' + String(last + 1).padStart(4, '0');
  }
  if (command === 'scaffold') {
    const ensured = W.BASE.map(([, kind]) => ensure(kind));
    const index = select('index');
    for (const doc of ensured.filter(doc => doc.id !== index.id)) {
      indexEntry(index, doc, words[doc.kind] || doc.kind);
    }
    // An empty decision index records the collection's actual inventory.
    const indexDoc = select('decision-index');
    if (!documents.some(doc => doc.kind === 'decision') && !sources.get(indexDoc.path)?.trim()) {
      introduction(indexDoc, `# ${words['decision-index']}\n\n| ADR | Status |\n|---|---|`);
    }
  } else if (command === 'section') {
    if (input.sections === undefined) {
      section(select(input.document), input);
    } else {
      if (!Array.isArray(input.sections) || !input.sections.length || Object.keys(input).length !== 1) {
        invalid('Supply a nonempty sections array of ordinary section inputs.');
      }
      for (const value of input.sections) {
        if (!object(value)) invalid('Each section must be an object.');
        section(select(value.document), value);
      }
    }
  } else if (command === 'append') {
    const doc = select(input.document);
    const parsed = M.sections(body(input.markdown));
    if (parsed.intro) invalid('Begin the Markdown with a level-2 section heading.');
    const key = heading => heading.normalize('NFKC').toLowerCase();
    const titles = new Set(initial.records.filter(record => owner(record)?.id === doc.id).map(record => key(record.title)));
    for (const entry of parsed.sections) {
      const match = entry.text.match(/^## ([^\r\n]+)\r?\n(?:[ \t]*\r?\n)*\*\*([a-z]+)\/([a-z]+)\*\*\r?\n([\s\S]+)$/u);
      if (!match) invalid('Start each section with a level-2 heading and a confidence/lifecycle line.');
      const heading = title(match[1]);
      if (titles.has(key(heading))) invalid(`Section already exists: ${heading}. Read it before revising.`);
      titles.add(key(heading));
      section(doc, { title: heading, confidence: match[2], lifecycle: match[3], body: match[4] });
    }
  } else if (command === 'reorganize') {
    if (input.revision !== initial.revision) S.fail('memory-changed', 'Read the current corpus before reorganizing.');
    const values = input.sections ?? [];
    const redirects = input.redirects ?? [];
    const introductions = input.introductions ?? [];
    if (![values, redirects, introductions].every(Array.isArray)) invalid('sections, redirects and introductions must be arrays.');
    const refs = new Map();
    const allocated = values.map(value => {
      if (!object(value)) invalid('Each section must be an object.');
      const id = initial.byId.get(value.id)?.stable ? value.id : fresh('AM');
      if (value.ref !== undefined) {
        if (typeof value.ref !== 'string' || !/^[A-Za-z][A-Za-z0-9_-]*$/.test(value.ref) || refs.has(value.ref)) invalid('Use unique local section refs containing letters, digits, hyphens or underscores.');
        refs.set(value.ref, id);
      }
      return id;
    });
    function resolve(id) {
      if (typeof id !== 'string') invalid('Section links must be IDs or @refs.');
      if (!id.startsWith('@')) return id;
      if (!refs.has(id.slice(1))) invalid(`Unknown local section ref: ${id}`);
      return refs.get(id.slice(1));
    }
    values.forEach((value, index) => {
      const old = initial.byId.get(value.id);
      if (old && ((value.confidence !== undefined && value.confidence !== old.confidence)
        || (value.lifecycle !== undefined && value.lifecycle !== old.lifecycle))) invalid('Reorganization preserves existing confidence and lifecycle; reconcile factual changes through update.');
      if (value.links !== undefined && !Array.isArray(value.links)) invalid('links must be an array.');
      section(select(value.document), { ...value, confidence: value.confidence ?? old?.confidence,
        lifecycle: value.lifecycle ?? old?.lifecycle, ...(value.links !== undefined ? { links: value.links.map(resolve) } : {}) }, '', allocated[index], { allowMove: true });
    });
    for (const redirect of redirects) {
      if (!object(redirect) || !Array.isArray(redirect.to) || !redirect.to.length) invalid('A redirect needs an existing id, its receipt and nonempty to IDs or @refs.');
      const old = initial.byId.get(redirect.id);
      if (!old) S.fail('memory-id-not-found', `Unknown memory ID: ${redirect.id}`);
      const targets = [...new Set(redirect.to.map(resolve))];
      if (targets.includes(old.id)) invalid('A moved section cannot refer to itself.');
      const destinations = targets.map(id => {
        const index = allocated.indexOf(id);
        const target = initial.byId.get(id);
        const doc = index < 0 ? target && owner(target) : select(values[index].document);
        if (!doc) invalid(`Unknown destination: ${id}`);
        return link(owner(old).path, doc.path, index < 0 ? target.title : values[index].title || target?.title || id);
      });
      section(owner(old), { id: old.id, expected: redirect.expected, title: old.title,
        body: (language === 'ko' ? '내용의 현재 위치: ' : 'Content now lives in: ') + destinations.join(', ') + '.',
        confidence: old.confidence, lifecycle: 'historical', always: false, links: targets });
    }
    for (const value of introductions) {
      if (!object(value)) invalid('Each introduction must be an object.');
      const doc = select(value.document);
      editable(doc);
      introduction(doc, body(value.body));
    }
    result.refs = Object.fromEntries(refs);
  } else if (command === 'document') {
    if (!['context', 'system-context', 'containers'].includes(input.kind)) invalid('Use document for context, system-context or containers.');
    const s = slug(input.slug);
    const doc = create(input.kind, input.title, s ? `${input.kind}/${s}.md` : undefined, s ? `${input.kind}-${s}` : undefined);
    addSections(doc, input.sections);
    indexEntry(ensure('index'), doc, input.title);
  } else if (command === 'component') {
    if (!/^CNT-\d+$/.test(input.container || '') || !documents.some(doc => doc.kind === 'containers'
      && new RegExp(`\\b${input.container}\\b`).test(sources.get(doc.path) || ''))) invalid('Select an existing CNT ID from the containers document.');
    const s = slug(input.slug);
    const doc = create('component', input.title, s ? `components/${input.container}-${s}.md` : `components/${input.container}.md`,
      s ? `component-${input.container}-${s}` : undefined);
    introduction(doc, `# ${title(input.title)}\n\n${words.container}: ${input.container}\n${words.reason}: ${title(input.reason)}`);
    addSections(doc, input.sections);
    const index = ensure('component-index');
    indexEntry(index, doc, input.title, `${input.container}: ${input.reason}`);
    indexEntry(ensure('index'), index, words['component-index']);
  } else if (command === 'decision') {
    if (!['accepted', 'proposed'].includes(input.status)) invalid('A new decision status must be accepted or proposed.');
    const date = input.date || 'unknown';
    if (date !== 'unknown' && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)) invalid('Use YYYY-MM-DD or unknown for the decision date.');
    if (!object(input.current) || !input.current.id) invalid('Supply the affected current section and its receipt.');
    const current = initial.byId.get(input.current.id);
    if (!current || ['decision', 'decision-index', 'index', 'component-index'].includes(current.kind)) invalid('Select a current architecture section.');
    if (!['current', 'planned'].includes(current.lifecycle)) invalid('A current decision effect needs an existing current or planned section.');
    let currentUpdate;
    if (input.current.body === undefined) {
      if (Object.keys(input.current).some(key => !['id', 'expected'].includes(key))) {
        invalid('Supply body, confidence and lifecycle to revise the current section, or only id and expected to append the ADR link.');
      }
      currentUpdate = {
        id: current.id,
        expected: input.current.expected,
        confidence: current.confidence,
        lifecycle: current.lifecycle,
      };
    } else {
      if (!['current', 'planned'].includes(input.current.lifecycle)) invalid('A current decision effect needs current or planned lifecycle.');
      currentUpdate = input.current;
    }
    const currentDoc = owner(current);
    const index = ensure('decision-index');
    const id = decisionNumber();
    const s = slug(input.slug);
    const doc = create('decision', input.title, s ? `decisions/${id}-${s}.md` : `decisions/${id}.md`, id);
    introduction(doc, `# ${id}: ${title(input.title)}\n\n- Status: ${input.status}\n- Decision date: ${date}\n- Supersedes: ${input.supersedes || 'none'}\n- Superseded by: none\n- Current document: ${link(doc.path, currentDoc.path, current.title)}`);
    section(doc, { title: words.decision, body: input.body, confidence: input.status === 'accepted' ? 'confirmed' : 'proposed',
      lifecycle: input.status === 'accepted' ? 'historical' : 'planned', paths: input.paths });
    section(currentDoc, currentUpdate, `\n\n${link(currentDoc.path, doc.path, id)}`);
    indexEntry(index, doc, `${id}: ${input.title}`, input.status);
    indexEntry(ensure('index'), index, words['decision-index']);
    if (input.supersedes) {
      if (input.status !== 'accepted') invalid('Only an accepted decision can supersede another decision.');
      const old = select(input.supersedes);
      if (old.kind !== 'decision') invalid('supersedes must identify an ADR.');
      const text = sources.get(old.path) || '';
      const intro = M.sections(text).intro;
      if (!/^- (?:Status|상태): (?:accepted|deprecated)\s*$/m.test(intro)
        || !/^- (?:Superseded by|대체한 결정|후속 결정): none\s*$/m.test(intro)) invalid('The previous ADR needs an accepted/deprecated status and an empty Superseded by field.');
      introduction(old, intro.replace(/^(- (?:Status|상태): )(?:accepted|deprecated)\s*$/m, '$1superseded')
        .replace(/^(- (?:Superseded by|대체한 결정|후속 결정): )none\s*$/m, `$1${id}`));
      indexEntry(index, old, text.split('\n')[0].replace(/^# /, ''), 'superseded');
    }
  } else invalid(`Unknown authoring command: ${command}`);
  return {
    payload: {
      documents: [...patches.values()].filter(item => item.intro || item.edits.length),
      ...(moves.length ? { moves } : {}),
    },
    result,
  };
}

function run(project, command, input = {}) {
  project = fs.realpathSync(project);
  const found = W.locate(project);
  if (!fs.existsSync(found.directory)) S.fail('memory-not-initialized', 'Run workflow.js init or record.js ensure first.');
  return S.exclusive(found.directory, () => {
    const pending = fs.existsSync(S.safePath(found.directory, `${S.WORK}/state.json`)) ? W.loadState(found.directory) : null;
    if (pending?.phase === 'applying') S.fail('memory-work-pending', 'Resume workflow.js apply first.');
    const draft = pending?.phase === 'draft';
    if (!draft && !found.existing?.manifest.managed) S.fail('memory-disabled', 'Memory is not initialized or is disabled.');
    const directory = draft ? W.draftDirectory(found.directory) : found.directory;
    const journal = S.safePath(directory, `${S.WORK}/record.json`);
    if (command === 'recover') {
      const saved = S.jsonFile(journal, 128 * 1024 * 1024);
      if (!saved) return { status: 'no-op', target: draft ? 'draft' : 'live' };
      R.publish(directory, []);
      return { status: 'resumed', target: draft ? 'draft' : 'live', paths: saved.entries.filter(entry => entry.path !== W.MANIFEST).map(entry => entry.path) };
    }
    if (fs.existsSync(journal)) S.fail('memory-record-pending', 'Resume author.js recover before authoring.');
    const manifestText = S.textFile(S.safePath(directory, W.MANIFEST), 256 * 1024);
    const manifest = parseManifest(manifestText);
    const state = { projectRoot: project, architectureRoot: directory, manifest };
    const sources = new Map(manifest.documents.map(doc => [doc.path, S.textFile(S.safePath(directory, doc.path))]));
    if (!draft && [...sources.values()].some(text => text === null)) S.fail('memory-document-missing', 'A registered document is missing.');
    if (command === 'read') return { target: draft ? 'draft' : 'live', ...M.read(corpus(state, sources), input) };
    const planned = plan(state, sources, command, input);
    if (!planned.payload.documents.length && !planned.payload.moves?.length) return { status: 'no-op', target: draft ? 'draft' : 'live', ...planned.result };
    const prepared = R.preparePatch(state, sources, {}, planned.payload);
    if (command === 'reorganize' && input.redirects?.length) {
      const retired = new Set(input.redirects.map(item => item.id));
      const nextSources = new Map(sources);
      for (const entry of prepared.entries) nextSources.set(entry.path, entry.after);
      // Historical callers keep their IDs. Current prerequisites select the actual
      // owners instead of accumulating forwarding records in every retrieval.
      const next = corpus(state, nextSources);
      for (const record of next.records) {
        if ((record.lifecycle !== 'historical' || retired.has(record.id)) && record.links.some(id => retired.has(id))) {
          invalid(`Update required links from ${record.id} to the destination sections before redirecting.`);
        }
        if (retired.has(record.id) && record.links.some(id => next.byId.get(id).lifecycle === 'historical')) {
          invalid('A moved section must point to current or planned destination sections.');
        }
      }
    }
    const changed = R.publish(directory, [...prepared.entries,
      { path: W.MANIFEST, before: S.hash(manifestText), after: JSON.stringify(state.manifest, null, 2) + '\n' }]);
    return { status: changed ? 'updated' : 'no-op', target: draft ? 'draft' : 'live', ...planned.result };
  });
}
function main() {
  try {
    const [command, ...args] = process.argv.slice(2);
    if (!['scaffold', 'document', 'component', 'decision', 'section', 'append', 'reorganize', 'read', 'recover'].includes(command)) invalid('Commands: scaffold, document, component, decision, section, append, reorganize, read, recover.');
    const options = {};
    const allowed = command === 'append' ? ['project-root', 'document'] : ['project-root'];
    for (let i = 0; i < args.length; i += 2) {
      const key = args[i].replace(/^--/, '');
      if (args[i] !== `--${key}` || !allowed.includes(key) || options[key] !== undefined || !args[i + 1]) invalid('Use --project-root and --document with append.');
      options[key] = args[i + 1];
    }
    let input = {};
    if (command !== 'scaffold' && command !== 'recover') {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(0));
      input = command === 'append' ? { document: options.document, markdown: text } : JSON.parse(text);
    }
    process.stdout.write(JSON.stringify(run(options['project-root'], command, input)) + '\n');
  } catch (error) {
    process.stderr.write(JSON.stringify({ error: { code: error.code || 'memory-author-failed', message: error.message } }) + '\n');
    process.exitCode = 1;
  }
}
if (require.main === module) main();
module.exports = { run, plan };
