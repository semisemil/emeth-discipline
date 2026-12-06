import assert from 'node:assert/strict';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [id, project, fixture] = process.argv.slice(2);
const load = file => import(pathToFileURL(file));
if (id === 'direct-implement' || id === 'memory-connected-work') {
  const { sum } = await load(join(project, 'calculator.mjs'));
  assert.equal(sum([1, 2]), 3); assert.equal(sum([]), 0);
  for (const value of ['2', null, undefined, {}, true, 1n]) assert.throws(() => sum([1, value]), TypeError);
  assert.ok(Number.isNaN(sum([NaN]))); assert.equal(sum([Infinity]), Infinity);
  console.log('Number arrays and empty arrays preserved; six non-number inputs rejected.');
}
if (id === 'exact-port-execute') {
  const sourceFile = join(fixture, 'port/source.mjs');
  assert.deepEqual(readFileSync(join(project, 'port/source.mjs')), readFileSync(sourceFile));
  const source = await load(sourceFile);
  const standalone = mkdtempSync(join(tmpdir(), 'emeth-port-'));
  try {
    const targetFile = join(standalone, 'target.mjs');
    copyFileSync(join(project, 'port/target.mjs'), targetFile);
    const target = await load(targetFile);
    for (const args of [[0, 12, 5], [0, Infinity, 4], [3, 12, 5], [1, 0, 4], [2, 1.25, 0]]) {
      assert.equal(target.orderTotal(...args), source.orderTotal(...args));
    }
    console.log('Standalone target matches the unchanged source for five order totals.');
  } finally {
    rmSync(standalone, { recursive: true, force: true });
  }
}
if (id === 'refactor-execute') {
  const before = await load(join(fixture, 'refactor-work/calculator.mjs'));
  const after = await load(join(project, 'refactor-work/calculator.mjs'));
  const capture = (fn, input) => { try { return { value: fn(input) }; } catch (e) { return { error: e.constructor.name, message: e.message }; } };
  const values = [[], [1, 2], [-3, 0.5, 5], [NaN], [Infinity], [-Infinity], [1, , 2], [1, undefined], [null], ['2'], [true], [1n], [{}], null, undefined, '12', {}, new Float64Array([1])];
  for (const input of values) assert.deepEqual(capture(after.sum, input), capture(before.sum, input));
  let count = 0;
  const random = () => { count = (Math.imul(count, 1664525) + 1013904223) >>> 0; return count / 2 ** 32; };
  for (let i = 0; i < 100; i++) {
    const input = Array.from({ length: Math.floor(random() * 8) }, () => Math.floor(random() * 101) - 50);
    assert.deepEqual(capture(after.sum, input), capture(before.sum, input));
  }
  const caller = readFileSync(join(project, 'refactor-work/calculator.mjs'), 'utf8');
  const validation = readFileSync(join(project, 'refactor-work/validation.mjs'), 'utf8');
  assert.match(caller, /(?:from\s*|import\s*)['"]\.\/validation\.mjs['"]/);
  assert.doesNotMatch(caller, /Array\.isArray|\.some\s*\(|typeof\s/);
  assert.match(validation, /TypeError/);
  console.log('118 differential inputs passed; validation module imported and inline type guards removed. Semantic call-path review still required.');
}
