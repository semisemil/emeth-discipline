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

// Only Codex uses TOML. Check the paths Setup reads on every parse, including
// restore and rollback, where there need not be a running host adapter.
const codexTypes = {
  model_instructions_file: 'string',
  features: { hooks: 'boolean', codex_hooks: 'boolean' },
  plugins: { '*': { enabled: 'boolean' } },
  hooks: { state: { '*': { enabled: 'boolean' } } },
};

// Dotted keys, tables and inline tables express the same configuration path.
// Keep quoted segments intact; dots inside a profile name are not separators.
function tomlBody(text, visit) {
  if (/\r(?!\n)/.test(text)) throw invalid();
  const TOMLParser = require('./vendor/toml');
  const tree = new TOMLParser(text, { tomlVersion: '1.0' }).parse();
  for (const token of tree.tokens) {
    if (token.type === 'Integer' && BigInt.asIntN(64, token.bigint) !== token.bigint) throw invalid();
  }
  function walk(entry, parent) {
    const key = [...parent, ...entry.key.keys.map(part => part.name ?? part.value)];
    const value = entry.type === 'TOMLTable' ? entry : entry.value;
    let expected = codexTypes;
    for (const field of key[0] === 'profiles' ? key.slice(2) : key) {
      if (typeof expected === 'string') throw invalid();
      expected = Object.hasOwn(expected, field) ? expected[field] : expected['*'];
      if (!expected) break;
    }
    if (typeof expected === 'string' && value.kind !== expected) throw invalid();
    if (typeof expected === 'object' && !(value.type === 'TOMLInlineTable' || value.kind === 'standard')) throw invalid();
    if (value.body) value.body.forEach(child => walk(child, key));
    else visit?.(key, value.value);
  }
  const body = tree.body[0].body;
  body.forEach(entry => walk(entry, []));
  return body;
}

function visitTomlValues(text, visit) {
  tomlBody((text || '').replace(/^\uFEFF/, ''), visit);
}

function tomlEntry(text, key) {
  if (key.length !== 1 || !/^[a-zA-Z0-9_-]+$/.test(key[0])) throw invalid();
  for (const entry of tomlBody(text)) {
    const [first] = entry.key.keys;
    if ((first.name ?? first.value) !== key[0]) continue;
    if (entry.type !== 'TOMLKeyValue' || entry.key.keys.length !== 1 ||
        entry.value.type !== 'TOMLValue' || typeof entry.value.value !== 'string') throw invalid();
    return entry;
  }
}

function tomlEdit(text, key, entry, value, newline) {
  if (value === undefined) {
    const [start, end] = entry.range;
    const line = text.lastIndexOf('\n', start - 1) + 1;
    const next = text.indexOf('\n', end);
    const tail = text.slice(end, next < 0 ? text.length : next);
    if (tail.trim()) return text.slice(0, start) + text.slice(end).trimStart();
    return text.slice(0, line) + (next < 0 ? '' : text.slice(next + 1));
  }
  if (typeof value !== 'string') throw invalid();
  const literal = JSON.stringify(value).replaceAll('\x7f', '\\u007f');
  if (!entry) return key[0] + ' = ' + literal + newline + text;
  const [start, end] = entry.value.range;
  return text.slice(0, start) + literal + text.slice(end);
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
    if (kind === 'toml') {
      const entry = tomlEntry(source, key);
      return {
        current: entry ? { exists: true, value: entry.value.value } : { exists: false, missingAt: 0 },
        edit: value => bom + tomlEdit(source, key, entry, value, newline),
      };
    }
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

module.exports = { readText, fileHash, assertHash, temporaryPath, atomicWrite, readKey, patchKey, visitTomlValues };
