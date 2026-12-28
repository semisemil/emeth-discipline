'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const { sha256 } = require('./contracts');

const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const fileHash = text => text === null ? null : sha256(text);
const invalid = () => new Error('Malformed or ambiguous Setup target');

function readText(file) {
  try {
    if (fs.lstatSync(path.dirname(file)).isSymbolicLink()) throw invalid();
    const info = fs.lstatSync(file);
    if (!info.isFile() || info.nlink !== 1) throw invalid();
    return utf8.decode(fs.readFileSync(file));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function assertHash(file, expected) {
  if (fileHash(readText(file)) !== expected) throw new Error('Setup target changed');
}

function temporaryPath(dir, transactionId = crypto.randomUUID()) {
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(transactionId)) throw invalid();
  return path.join(dir, '.emeth-' + transactionId + '.tmp');
}

// Write and validate the exact bytes being installed. Never unlink the old
// destination to work around a failed rename (notably on Windows).
function atomicWrite(file, text, validate, expected = fileHash(readText(file)), transactionId) {
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const temp = temporaryPath(dir, transactionId);
  const mode = expected === null ? 0o600 : fs.statSync(file).mode & 0o777;
  const fd = fs.openSync(temp, 'wx', mode);
  try {
    try {
      fs.writeFileSync(fd, text, 'utf8');
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    function verify(candidate) {
      const actual = readText(candidate);
      if (actual !== text) throw new Error('Setup write verification failed');
      validate(actual);
    }
    verify(temp);
    assertHash(file, expected);
    fs.renameSync(temp, file);
    verify(file);
  } finally {
    fs.rmSync(temp, { force: true });
  }
}

// JSON.parse validates grammar; token ranges preserve unrelated text verbatim
// (including large integers and escaped strings) and reveal duplicate names.
function jsonTree(text) {
  JSON.parse(text);
  const token = /"(?:\\.|[^"\\])*"|[{}[\],:]|[^\s{}[\],:]+/gy;
  let index = 0;
  function peek() {
    while (/\s/.test(text[index])) index++;
    return text[index];
  }
  function take() {
    peek();
    token.lastIndex = index;
    const match = token.exec(text);
    if (!match) throw invalid();
    index = token.lastIndex;
    return match[0];
  }
  function node() {
    peek();
    const start = index;
    const first = take();
    const members = first === '{' ? new Map() : null;
    if (members || first === '[') {
      const close = members ? '}' : ']';
      while (peek() !== close) {
        if (members) {
          const nameStart = index;
          const name = JSON.parse(take());
          if (members.has(name)) throw invalid();
          take(); // colon
          members.set(name, { nameStart, ...node() });
        } else node();
        if (peek() === ',') take();
      }
      take();
    }
    return { start, end: index, members };
  }
  const root = node();
  if (!root.members) throw invalid();
  return root;
}

function jsonEntry(text, key) {
  let parent = jsonTree(text);
  const chain = [];
  for (const name of key) {
    if (!parent.members) throw invalid();
    const child = parent.members.get(name);
    chain.push({ parent, child });
    if (!child) break;
    parent = child;
  }
  return chain;
}

function jsonEdit(text, key, chain, value, newline, pruneFrom) {
  let i = chain.length - 1;
  if (value === undefined) {
    while (i > pruneFrom && chain[i].parent.members.size === 1) i--;
    const { parent, child } = chain[i];
    const siblings = [...parent.members.values()];
    const n = siblings.indexOf(child);
    if (n > 0) return text.slice(0, siblings[n - 1].end) + text.slice(child.end);
    const end = siblings.length > 1 ? siblings[1].nameStart : child.end;
    return text.slice(0, child.nameStart) + text.slice(end);
  }
  const { parent, child } = chain[i];
  const indent = text.match(/\n([ \t]+)"/)?.[1] || '  ';
  const prefix = text.slice(0, parent.start).split('\n').pop().match(/^[ \t]*/)[0];
  const multiline = text.slice(parent.start, parent.end).includes('\n') || text.includes('\n');
  const format = item => JSON.stringify(item, null, multiline ? indent : 0)
    .replaceAll('\n', newline + prefix + indent);
  if (child) return text.slice(0, child.start) + format(value) + text.slice(child.end);
  for (let j = key.length - 1; j > i; j--) value = { [key[j]]: value };
  const last = [...parent.members.values()].at(-1);
  const pos = last ? last.end : parent.start + 1;
  const before = (last ? ',' : '') + (multiline ? newline + prefix + indent : '');
  const after = !last && !text.slice(pos, parent.end).includes('\n') && multiline ? newline + prefix : '';
  return text.slice(0, pos) + before + JSON.stringify(key[i]) + ': ' + format(value) + after + text.slice(pos);
}

function parse(text, kind, key) {
  try {
    if (!Array.isArray(key) || !key.length || key.some(name => typeof name !== 'string')) throw invalid();
    const bom = text?.startsWith('\uFEFF') ? '\uFEFF' : '';
    const source = text === null ? (kind === 'json' ? '{\n}\n' : '') : text.slice(bom.length);
    const newline = source.includes('\r\n') ? '\r\n' : '\n';
    if (kind === 'toml') return require('./hosts/codex-config').parseToml(source, key, bom, newline);
    if (kind !== 'json') throw invalid();
    const chain = jsonEntry(source, key);
    const { child } = chain.at(-1);
    return {
      current: child ? { exists: true, value: JSON.parse(source.slice(child.start, child.end)) }
        : { exists: false, missingAt: chain.length - 1 },
      edit: (value, pruneFrom) => bom + jsonEdit(source, key, chain, value, newline, pruneFrom),
    };
  } catch { throw invalid(); }
}

function readKey(text, kind, key) {
  return parse(text, kind, key).current;
}

// null text = absent file. undefined value = remove only the specified key.
// Prune empty ancestors only down to the first key known absent at acquisition.
function patchKey(text, kind, key, value, pruneFrom = key.length - 1) {
  const { current, edit } = parse(text, kind, key);
  if (isDeepStrictEqual(current.value, value)) return text;
  const next = edit(value, pruneFrom);
  if (!isDeepStrictEqual(readKey(next, kind, key).value, value)) throw invalid();
  return next;
}

module.exports = { readText, fileHash, assertHash, temporaryPath, atomicWrite, readKey, patchKey };
