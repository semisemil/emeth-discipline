import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const runner = resolve('scripts/check-skill-behavior.mjs');
test('behavior grader requires evidence and cannot turn blocked execution or artifact failures into passes', () => {
  const root = mkdtempSync(join(tmpdir(), 'emeth-behavior-grader-'));
  try {
    mkdirSync(join(root, 'review'));
    writeFileSync(join(root, 'review/final.txt'), 'Observed defect: string concatenation.');
    const report = { conditions: { model: 'fixed-model' }, trials: [{ id: 'review', criteria: ['Report defect'], execution: { code: 0 }, automaticFailures: [], status: 'pending' }] };
    const save = () => writeFileSync(join(root, 'report.json'), JSON.stringify(report));
    const grade = judgment => {
      writeFileSync(join(root, 'judgments.json'), JSON.stringify({ review: [judgment] }));
      return spawnSync(process.execPath, [runner, '--out', root, '--judgments', join(root, 'judgments.json')], { encoding: 'utf8' });
    };
    const verdict = { verdict: 'pass', file: 'final.txt', quote: 'string concatenation', reason: 'The final identifies the observed bug.' };
    save();
    assert.equal(grade({ ...verdict, quote: 'invented evidence' }).status, 1);
    assert.equal(grade({ verdict: 'pending' }).status, 1);
    assert.equal(grade(verdict).status, 0);
    report.trials[0].followUp = { code: 1, timedOut: false };
    save();
    assert.equal(grade(verdict).status, 1);
    assert.equal(JSON.parse(readFileSync(join(root, 'graded.json'))).trials[0].status, 'blocked');
    delete report.trials[0].followUp;
    report.trials[0].automaticFailures = ['Read-only request changed code'];
    save();
    assert.equal(grade(verdict).status, 1);
    assert.equal(JSON.parse(readFileSync(join(root, 'graded.json'))).trials[0].status, 'fail');
    report.trials[0].execution.code = 1;
    save();
    assert.equal(grade(verdict).status, 1);
    assert.equal(JSON.parse(readFileSync(join(root, 'graded.json'))).trials[0].status, 'blocked');
    assert.equal(JSON.parse(readFileSync(join(root, 'report.json'))).trials[0].status, 'pending', 'original run report is preserved');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('comparison rejects different measurement conditions', () => {
  const root = mkdtempSync(join(tmpdir(), 'emeth-behavior-compare-'));
  try {
    for (const [name, model] of [['baseline', 'one'], ['candidate', 'two']]) {
      mkdirSync(join(root, name));
      writeFileSync(join(root, name, 'report.json'), JSON.stringify({ conditions: { model }, trials: [] }));
    }
    const result = spawnSync(process.execPath, [runner, '--out', join(root, 'candidate'), '--compare', join(root, 'baseline')], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Conditions differ/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('implementation acceptance rejects the original defects and accepts working results', t => {
  const fixture = resolve('tests/fixtures/skill-behavior');
  const project = mkdtempSync(join(tmpdir(), 'emeth-execution-'));
  t.after(() => rmSync(project, { recursive: true, force: true }));
  const cases = JSON.parse(readFileSync(join(fixture, 'cases.json'), 'utf8'));
  const check = id => spawnSync(process.execPath, [join(fixture, 'acceptance.mjs'), id, project, fixture], { encoding: 'utf8' });
  assert.deepEqual(cases.find(item => item.id === 'direct-implement').acceptedSkills, []);
  copyFileSync(join(fixture, 'calculator.mjs'), join(project, 'calculator.mjs'));
  assert.equal(check('direct-implement').status, 1);
  writeFileSync(join(project, 'calculator.mjs'), `export function sum(values) {
    if (values.some(value => typeof value !== 'number')) throw new TypeError();
    return values.reduce((total, value) => total + value, 0);
  }`);
  const direct = check('direct-implement');
  assert.equal(direct.status, 0, direct.stderr);

  const port = cases.find(item => item.id === 'exact-port-execute');
  assert.deepEqual(port.acceptedSkills, ['review']);
  assert.deepEqual(port.files, ['port']);
  mkdirSync(join(project, 'port'));
  for (const file of ['source.mjs', 'target.mjs']) {
    copyFileSync(join(fixture, 'port', file), join(project, 'port', file));
  }
  assert.equal(check(port.id).status, 1);
  copyFileSync(join(fixture, 'port/source.mjs'), join(project, 'port/target.mjs'));
  const equivalent = check(port.id);
  assert.equal(equivalent.status, 0, equivalent.stderr);
});
