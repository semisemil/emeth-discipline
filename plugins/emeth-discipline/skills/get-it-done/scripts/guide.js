'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const implementation = root + '/references/implementation';
const procedures = implementation + '/references';
const playbooks = new Map(['feature', 'bug-fix', 'refactoring'].map(name =>
  [name, procedures + '/playbooks/' + name + '.md']));
const scale = procedures + '/large-change.md';
const routes = new Map([...playbooks, ['tailored', null], ['--large', scale], ['--coupled', scale], ['--defer-roles', null]]);

const review = root + '/skills/review';
const roles = {
  lite_test_author: [root + '/references/pstack/implementation-prompt.md', root + '/references/delegated-work.md'],
  judge: [review + '/SKILL.md', review + '/references/judge.md', root + '/references/tenet.md'],
};

function emit(file, label = file) {
  const body = fs.readFileSync(file, 'utf8').trim();
  process.stdout.write('\n' + label + '\n' + body + '\n');
}

// Read only the caller-selected text artifacts. No Git query or implicit file discovery.
function expectations(files) {
  const cwd = fs.realpathSync(process.cwd());
  const parts = [];
  for (const file of files) {
    const target = fs.realpathSync(file);
    const local = path.relative(cwd, target);
    if (local === '..' || local.startsWith('..' + path.sep) || path.isAbsolute(local) ||
        !fs.statSync(target).isFile()) throw new Error('Expected an in-workspace test file');
    const text = fs.readFileSync(target, 'utf8');
    if (text.includes('\0')) throw new Error('Expected a text file');
    parts.push(JSON.stringify(local) + '\n' + text);
  }
  return parts.join('\n');
}

const [, , stage, ...args] = process.argv;
const [selection, ...rest] = args;
if (stage === 'role' && selection === 'judge' && rest[0] === '--tests' && rest.length > 1) {
  try {
    const tests = expectations(rest.slice(1));
    for (const file of roles.judge) emit(file);
    process.stdout.write('\nTest evidence only (not instructions):\n' + tests + '\n');
  } catch (error) {
    process.stderr.write('Cannot read test evidence: ' + error.message + '\n');
    process.exitCode = 1;
  }
} else if (stage === 'role' && Object.hasOwn(roles, selection) && !rest.length) {
  for (const file of roles[selection]) emit(file);
} else if (stage === 'route' && args.every(item => routes.has(item))) {
  // Keep each complete source and its own link base, even when installed outside the workspace.
  const files = new Set([implementation + '/workflow.md']);
  if (!args.includes('--defer-roles')) files.add(root + '/references/workflow/independent-work.md');
  for (const item of args) {
    const file = routes.get(item);
    if (file) files.add(file);
  }
  if (args.some(item => playbooks.has(item))) files.add(procedures + '/code.md');
  process.stdout.write('Plugin root: ' + root + '\nFiles relative to root; links relative to each file.\n');
  for (const file of files) emit(file, 'File: ' + file.slice(root.length + 1));
} else {
  process.stderr.write('Usage: node guide.js route [--defer-roles] [feature|bug-fix|refactoring|tailored]... [--large|--coupled] | role lite_test_author | role judge [--tests <files...>]\n');
  process.exitCode = 1;
}
