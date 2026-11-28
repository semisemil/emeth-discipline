'use strict';

const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { CONFIG, inside } = require('../../../lib/document-roots.js');
const { fail } = require('./storage.js');

function git(project, args, { optional = false, timeout } = {}) {
  const result = spawnSync('git', ['--no-pager', ...args], {
    cwd: project, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout, windowsHide: true,
  });
  if (result.status !== 0 || result.error) {
    if (optional) return null;
    fail('memory-git-failed', (result.error?.message || result.stderr || 'Git failed').trim().slice(0, 1200));
  }
  return result.stdout;
}

function isMemoryPath(name, root, project) {
  const directory = path.resolve(project, root);
  return name === CONFIG || (path.relative(project, directory) !== '' && inside(project, directory)
    && inside(directory, path.resolve(project, name)));
}

function sourceChanges(project, base, revision, root, options) {
  if (!base) return null;
  if (!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i.test(base)) fail('memory-checkpoint-invalid', 'Checkpoint must be a full commit ID.');
  const fields = git(project, ['diff', '--relative', '--name-status', '-z', '--find-renames',
    `${base}^{commit}`, `${revision}^{commit}`, '--', '.'], options).split('\0');
  const changes = [];
  for (let index = 0; index < fields.length && fields[index];) {
    const status = fields[index++];
    const names = [fields[index++]];
    if (/^[RC]/.test(status)) names.push(fields[index++]);
    if (names.some((name) => typeof name !== 'string' || !name)) fail('memory-diff-invalid', 'Incomplete Git path record.');
    if (!names.every((name) => isMemoryPath(name, root, project))) changes.push({ status, paths: names });
  }
  return changes;
}

module.exports = { git, isMemoryPath, sourceChanges };
