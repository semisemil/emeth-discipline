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

const stage = process.argv[2];
if (process.argv.length !== 3 || !Object.hasOwn(stages, stage)) {
  process.stderr.write('Usage: node guide.js <route|sketch|design|review|implement>\n');
  process.exitCode = 1;
} else {
  if (stage === 'route') {
    const workflow = fs.readFileSync(implementation + '/workflow.md', 'utf8');
    const criteria = workflow.split('## Implementation workflow')[1].split('### Applying the decisions')[0];
    process.stdout.write(criteria.trim() + '\n');
  }
  process.stdout.write(stages[stage].join('\n') + '\n');
}
