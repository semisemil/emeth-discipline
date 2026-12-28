'use strict';

const invalid = () => new Error('Malformed Codex configuration');

// Only Codex uses TOML. Check the paths Setup reads on every parse, including
// restore and rollback, where there need not be a running host adapter.
const codexTypes = {
  model_instructions_file: 'string',
  features: { plugins: 'boolean', hooks: 'boolean', codex_hooks: 'boolean' },
  plugins: { '*': { enabled: 'boolean' } },
  hooks: { state: { '*': { enabled: 'boolean' } } },
};

// Dotted keys, tables and inline tables express the same configuration path.
// Keep quoted segments intact; dots inside a profile name are not separators.
function tomlBody(text, visit) {
  if (/\r(?!\n)/.test(text)) throw invalid();
  const TOMLParser = require('../vendor/toml');
  const tree = new TOMLParser(text, { tomlVersion: '1.1' }).parse();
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

function parseToml(source, key, bom, newline) {
  const entry = tomlEntry(source, key);
  return {
    current: entry ? { exists: true, value: entry.value.value } : { exists: false, missingAt: 0 },
    edit: value => bom + tomlEdit(source, key, entry, value, newline),
  };
}

module.exports = { parseToml, visitTomlValues };
