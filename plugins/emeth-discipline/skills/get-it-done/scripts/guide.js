'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const implementation = root + '/references/implementation';
const procedures = implementation + '/references';
const stages = {
  route: [implementation + '/workflow.md#implementation-workflow'],
  sketch: [procedures + '/blueprint.md#phase-b-sketch', root + '/references/ensemble/workflow.md#phase-a-frame'],
  design: [root + '/skills/design/references/documents.md', root + '/skills/design/references/document-status.md'],
  review: ['Caller: ' + root + '/references/ensemble/workflow.md#independent-review', 'Judge: ' + root + '/skills/review/SKILL.md'],
  implement: [
    procedures + '/playbooks/bug-fix.md',
    procedures + '/playbooks/feature.md',
    procedures + '/playbooks/refactoring.md',
    procedures + '/large-change.md',
  ],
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

const [, , stage, selection, ...rest] = process.argv;
const playbook = stages.implement.find(file => file.endsWith('/playbooks/' + selection + '.md'));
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
} else if (Object.hasOwn(stages, stage) && !rest.length &&
    (selection === undefined || (stage === 'route' && playbook))) {
  if (stage === 'route') {
    const workflow = fs.readFileSync(implementation + '/workflow.md', 'utf8');
    const criteria = workflow.split('## Implementation workflow')[1].split('### Applying the decisions')[0];
    process.stdout.write(criteria.trim() + '\n');
  }
  process.stdout.write(stages[stage].join('\n') + '\n');
  if (playbook) {
    emit(playbook);
    emit(review + '/references/quality/references/code.md');
  }
} else {
  process.stderr.write('Usage: node guide.js route [feature|bug-fix|refactoring] | role lite_test_author | role judge [--tests <files...>] | sketch | design | review | implement\n');
  process.exitCode = 1;
}
