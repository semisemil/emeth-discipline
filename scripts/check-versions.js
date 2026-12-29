#!/usr/bin/env node
'use strict';

const { hash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const pluginRoot = path.resolve(__dirname, '../plugins/emeth-discipline');

function checkVersions(root = pluginRoot) {
  const read = (directory) => JSON.parse(fs.readFileSync(path.join(root, directory, 'plugin.json'), 'utf8'));
  const codex = read('.codex-plugin');
  const claude = read('.claude-plugin');
  const antigravity = read('.antigravity-plugin');
  if (!codex.name || !codex.version || [claude, antigravity].some(manifest =>
    manifest.name !== codex.name || manifest.version !== codex.version)) {
    throw new Error('Codex, Claude and Antigravity plugin names and versions must match the .codex-plugin/plugin.json source.');
  }
  return codex.version;
}

function checkRulesIntegrity(root) {
  const manifest = 'lib/setup/hosts/rules-integrity.json';
  const groups = JSON.parse(fs.readFileSync(path.join(root, manifest), 'utf8'));
  const mismatches = Object.values(groups).flatMap(group =>
    Object.keys(group).filter(file => hash('sha256', fs.readFileSync(path.join(root, file))) !== group[file]));
  if (mismatches.length) {
    throw new Error(`Setup would reject these startup files: ${mismatches.join(', ')}. Review changes and update ${manifest}.`);
  }
}

if (require.main === module) {
  try {
    console.log(`Plugin versions match: ${checkVersions()}`);
    checkRulesIntegrity(pluginRoot);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { checkVersions };
