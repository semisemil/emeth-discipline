'use strict';

const path = require('node:path');
const { readMarkdownSection } = require('./markdown-section.js');

function validateDocumentPaths(paths) {
  if (!Array.isArray(paths) || paths.some(value => typeof value !== 'string'
      || !value.endsWith('.md') || /[\x00-\x1f<>:"\\|?*]/.test(value)
      || value.split('/').some(part => !part || part === '.' || part === '..'
        || /[. ]$/.test(part) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part))
      || path.posix.normalize(value) !== value || path.posix.isAbsolute(value)
      || value.toLowerCase() === 'design.md' || value.split('/')[0].toLowerCase() === 'revisions')
      || new Set(paths.map(value => value.toLowerCase())).size !== paths.length) {
    throw Object.assign(new Error('Supply unique Markdown paths inside the Design directory, excluding DESIGN.md and revisions'), { code: 'design-document-path-invalid' });
  }
  return paths;
}

function readDesignDocuments(root, record, { document, text = record.source.text } = {}) {
  const paths = record.metadata.documents || [];
  if (document !== undefined && !paths.includes(document)) return [];
  const { readSecureRecord, parseFrontmatter, parseDesignMetadata } = require('../dashboard/records/record-parser.js');
  const directory = path.dirname(record.source.filePath);
  root = record.source.root || root;
  assertDocumentSetAvailable(record.source.filePath);
  const readOverview = () => readSecureRecord(record.source.filePath, { root, directory }).content;
  const overview = text ?? readOverview();
  const current = parseFrontmatter(overview);
  if (current.body !== record.body || JSON.stringify(parseDesignMetadata(current.metadataText)) !== JSON.stringify(record.metadata)) {
    throw Object.assign(new Error('Design changed while reading its document set'), { code: 'document-changed' });
  }
  const documents = (document === undefined ? paths : [document]).map(name => {
    const file = path.join(directory, ...name.split('/'));
    try {
      const { content } = readSecureRecord(file, { root, directory });
      return { path: path.posix.join(path.posix.dirname(record.relativePath), name), body: content };
    } catch (error) {
      error.document = name;
      throw error;
    }
  });
  assertDocumentSetAvailable(record.source.filePath);
  if (readOverview() !== overview) {
    throw Object.assign(new Error('Design changed while reading its document set'), { code: 'document-changed' });
  }
  return documents;
}

function designSourceResult(record, { text = record.source.text, documents, document, section, includeAbsolutePath }) {
  const name = document ?? 'DESIGN.md';
  let selected = { path: record.relativePath, text };
  if (name !== 'DESIGN.md') {
    validateDocumentPaths([name]);
    const reference = path.posix.join(path.posix.dirname(record.relativePath), name);
    const detail = documents.find(entry => entry.path === reference);
    if (!detail) {
      throw Object.assign(new Error(`등록된 상세 문서가 아닙니다: ${name}`), { code: 'contract-unavailable' });
    }
    selected = { path: detail.path, text: detail.body };
  }
  if (section !== undefined) {
    selected.text = readMarkdownSection(name === 'DESIGN.md' ? record.body : selected.text, section);
  }
  return { id: record.id, ...selected,
    ...(includeAbsolutePath ? { absolute_path: path.join(path.dirname(record.source.filePath), name) } : {}),
    ...(document === undefined && section === undefined ? { documents } : {}) };
}

// The pending record survives only an interrupted write, so the failure itself names the recovery command.
function recoveryMessage(file, reason) {
  const id = /^(DESIGN-\d{4,})/.exec(path.basename(path.dirname(file)))?.[1] || '<DESIGN-ID>';
  const writer = path.resolve(__dirname, '..', 'writers', 'document-writer.js');
  return `${reason}. Run node "${writer}" recover --project-root <project> --id ${id} to restore the files from before that write, then reapply the change.`;
}

function assertDocumentSetAvailable(file) {
  const fs = require('node:fs');
  if (fs.existsSync(path.join(path.dirname(file), '.design-set-pending.json'))) {
    throw Object.assign(new Error(recoveryMessage(file, 'Design document-set publication was interrupted')), { code: 'design-document-set-pending' });
  }
}

module.exports = { validateDocumentPaths, readDesignDocuments, designSourceResult, assertDocumentSetAvailable, recoveryMessage };
