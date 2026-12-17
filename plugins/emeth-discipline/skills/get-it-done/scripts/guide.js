'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const implementation = root + '/references/implementation';
const procedures = implementation + '/references';
const playbooks = new Map(['feature', 'bug-fix', 'refactoring'].map(name =>
  [name, procedures + '/playbooks/' + name + '.md']));
const scale = procedures + '/large-change.md';
const routes = new Map([...playbooks, ['tailored', null], ['--large', scale], ['--coupled', scale]]);
const stages = {
  sketch: [procedures + '/blueprint.md#phase-b-sketch', root + '/references/ensemble/workflow.md#phase-a-frame'],
  design: [root + '/skills/design/references/documents.md', root + '/skills/design/references/document-status.md'],
  review: ['Caller: ' + root + '/references/ensemble/workflow.md#independent-review', 'Judge: ' + root + '/skills/review/SKILL.md'],
  implement: [...playbooks.values(), scale],
};

const review = root + '/skills/review';
const roles = {
  lite_test_author: [root + '/references/pstack/implementation-prompt.md', root + '/references/delegated-work.md'],
  judge: [review + '/SKILL.md', root + '/references/tenet.md'],
};

function emit(file) {
  const body = fs.readFileSync(file, 'utf8').trim();
  process.stdout.write('\n' + file + '\n' + body + '\n');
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
  // Emit complete sources, resolving each one's links from its own directory.
  for (const file of [implementation + '/workflow.md', root + '/references/workflow/independent-work.md']) {
    const guidance = fs.readFileSync(file, 'utf8').trim().replace(/\]\(([^)]+\.md)(#[^)]+)?\)/g,
      (_, target, anchor = '') => '](' + path.resolve(path.dirname(file), target).replaceAll('\\', '/') + anchor + ')');
    process.stdout.write(file + '\n' + guidance + '\n');
  }
  for (const procedure of new Set(args.map(item => routes.get(item)))) {
    if (procedure) emit(procedure);
  }
  if (args.some(item => playbooks.has(item))) emit(review + '/references/quality/references/code.md');
} else if (Object.hasOwn(stages, stage) && !args.length) {
  process.stdout.write(stages[stage].join('\n') + '\n');
} else {
  process.stderr.write('Usage: node guide.js route [feature|bug-fix|refactoring|tailored]... [--large|--coupled] | role lite_test_author | role judge [--tests <files...>] | sketch | design | review | implement\n');
  process.exitCode = 1;
}
