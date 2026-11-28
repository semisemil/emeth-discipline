'use strict';

const fs = require('node:fs');
const { withFileLock } = require('../../../lib/file-lock');
const path = require('node:path');
const crypto = require('node:crypto');
const roots = require('../../../lib/document-roots.js');
const { TextDecoder } = require('node:util');

const WORK = '.architecture-memory/work';
function fail(code, message) { throw Object.assign(new Error(message), { code }); }
function relative(value) {
  if (typeof value !== 'string' || !value || /[\\\x00-\x1f:*?]/.test(value) || path.isAbsolute(value)
      || value.split('/').some((part) => !part || part === '.' || part === '..')) {
    fail('memory-path-invalid', `Expected normalized relative path: ${value}`);
  }
  return value;
}
function safePath(root, name) {
  relative(name);
  let target = fs.realpathSync(root);
  for (const part of name.split('/')) {
    target = path.join(target, part);
    try { if (fs.lstatSync(target).isSymbolicLink()) fail('memory-symlink', `Symbolic link is outside the write contract: ${name}`); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  return target;
}
function textFile(file, maxBytes = 2 * 1024 * 1024) {
  if (!fs.existsSync(file)) return null;
  if (!fs.statSync(file).isFile() || fs.statSync(file).size > maxBytes) fail('memory-file-invalid', `Invalid or oversized file: ${file}`);
  return new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file));
}
function jsonFile(file, maxBytes) {
  const source = textFile(file, maxBytes);
  if (source === null) return null;
  try { return JSON.parse(source); } catch { fail('memory-json-invalid', `Invalid JSON: ${file}`); }
}
function atomicWrite(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.${crypto.randomUUID()}.tmp`;
  try { fs.writeFileSync(temporary, text, { flag: 'wx' }); fs.renameSync(temporary, file); }
  finally { if (fs.existsSync(temporary)) fs.unlinkSync(temporary); }
}
function hash(value) { return value === null ? null : crypto.createHash('sha256').update(value).digest('hex'); }
function saveJson(file, value) { atomicWrite(file, `${JSON.stringify(value, null, 2)}\n`); }
function assertPublished(directory) {
  const pending = jsonFile(safePath(directory, `${WORK}/state.json`), 128 * 1024 * 1024);
  if (pending && (pending.schema_version !== 1 || !['draft', 'applying', 'applied'].includes(pending.phase))) fail('memory-state-invalid', 'Invalid publication state; inspect the pending workflow before retrieval.');
  if (pending?.phase === 'applying') fail('memory-applying', 'Memory publication is incomplete; resume workflow.js apply first.');
  if (jsonFile(safePath(directory, `${WORK}/record.json`), 128 * 1024 * 1024)) fail('memory-record-pending', 'Resume record.js ensure before relying on an interrupted record publication');
}
function exclusive(root, action) {
  const file = safePath(root, `${WORK}/lock`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const ignored = safePath(root, `${WORK}/.gitignore`);
  if (!fs.existsSync(ignored)) fs.writeFileSync(ignored, '*\n');
  return withFileLock(file, action, { code: 'memory-locked', message: 'Memory is locked; inspect its owner before removing it.' });
}
module.exports = { WORK, fail, relative, safePath, textFile, jsonFile, atomicWrite, hash, saveJson, assertPublished, exclusive,
  MANIFEST: roots.ARCHITECTURE_MANIFEST, architectureRoot: roots.architectureRoot, prepareRoot: roots.prepareRoot };
