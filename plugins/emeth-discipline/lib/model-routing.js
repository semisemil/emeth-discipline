#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const host = require('./host');
const models = require('../references/model-routing/models.json');

const policies = {
  codex: 'codex.md',
  claude: 'claude-code.md',
  antigravity: 'antigravity.md',
};

try {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== '--host' || !Object.hasOwn(policies, args[1]))) {
    throw new Error('Usage: node model-routing.js [--host codex|claude|antigravity]');
  }
  const currentHost = args[1] ?? host.name(process.env, { fallback: null });
  if (!currentHost) throw new Error('Cannot identify the active agent environment. Run this command from its shell tool.');
  const read = file => fs.readFileSync(path.join(__dirname, '..', 'references', 'model-routing', file), 'utf8');
  const bindings = Object.entries(models[currentHost]).map(([tier, { model, effort }]) =>
    `- ${tier}: ${model}${effort ? ' (' + effort + ')' : ''}`);
  process.stdout.write([read('common.md'), read(policies[currentHost]), ...bindings].join('\n') + '\n');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
