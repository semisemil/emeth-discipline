'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const { resolveContract } = require('../plugins/emeth-discipline/dashboard/records/development-contracts.js');
const { buildProjectIndex } = require('../plugins/emeth-discipline/dashboard/records/project-index.js');
const memory = require('../plugins/emeth-discipline/skills/architecture-memory/scripts/memory.js');
const recording = require('../plugins/emeth-discipline/skills/architecture-memory/scripts/record.js');
const storage = require('../plugins/emeth-discipline/skills/architecture-memory/scripts/storage.js');
const workflow = require('../plugins/emeth-discipline/skills/architecture-memory/scripts/workflow.js');
const repo = path.resolve(__dirname, '../plugins/emeth-discipline');
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'emeth-design-'));
  const project = path.join(root, 'project');
  fs.mkdirSync(project);
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const env = { ...process.env, APPDATA: path.join(root, 'config'), XDG_CONFIG_HOME: path.join(root, 'config') };
  const write = (name, text) => { const file = path.join(project, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
  return { root, project, env, write, read: name => fs.readFileSync(path.join(project, name), 'utf8') };
}
function legacySpec(id) {
  return `---\n${JSON.stringify({ schema_version: 2, id, title: '알림 설계', kind: 'feature', status: 'ready', revision: 1,
    supersedes: [], superseded_by: null, related_issues: [] }, null, 2)}\n---\n\n# 기존 계약\n`;
}
function create(f, { id, status = 'ready', supersedes = [] } = {}, extra = []) {
  const result = spawnSync(process.execPath, [path.join(repo, 'writers/document-writer.js'), 'create',
    '--project-root', f.project, '--title', '알림 설계', '--slug', 'notification', '--status', status,
    ...(id ? ['--id', id] : []), ...supersedes.flatMap(previous => ['--supersedes', previous]), ...extra],
  { input: '# 알림 설계\n\n접수에 성공하면 처리 ID를 반환한다.', encoding: 'utf8', env: f.env, windowsHide: true });
  return { ...result, value: result.status === 0 ? JSON.parse(result.stdout) : JSON.parse(result.stderr) };
}
function section(id, value) { return `## ${id}\n<!-- am: {"id":"${id}","terms":["offline"]} -->\n\n**confirmed/current**\n\n${value}\n`; }
function receipt(f, id) { return memory.read(memory.loadRecords(f.project), { ids: [id] }).documents.flatMap(d => d.sections).find(s => s.id === id).receipt; }

test('a major Spec write still archives the previous Spec', t => {
  const f = fixture(t);
  const file = '.emeth/specs/SPEC-0001-original/SPEC.md';
  const original = legacySpec('SPEC-0001');
  f.write(file, original);
  const updated = original.replace('"revision": 1', '"revision": 2').replace('기존 계약', '변경 계약');
  const result = spawnSync(process.execPath, [path.join(repo, 'writers/document-writer.js'), 'write',
    '--project-root', f.project, '--kind', 'spec', '--relative-path', file, '--change-kind', 'major'],
  { input: updated, encoding: 'utf8', env: f.env, windowsHide: true });
  assert.equal(result.status, 0, result.stderr);
  const snapshot = '.emeth/specs/SPEC-0001-original/revisions/REV-1.md';
  assert.deepEqual(JSON.parse(result.stdout).write.snapshot, { status: 'created', path: snapshot });
  assert.equal(f.read(snapshot), original);
  assert.equal(f.read(file), updated);
});

test('Windows fallback never overwrites a late Spec snapshot or publishes the change', { skip: process.platform !== 'win32' }, t => {
  const f = fixture(t);
  const file = '.emeth/specs/SPEC-0001-original/SPEC.md';
  const original = legacySpec('SPEC-0001');
  f.write(file, original);
  const snapshot = '.emeth/specs/SPEC-0001-original/revisions/REV-1.md';
  const code = `const fs = require('node:fs');
    fs.linkSync = (from, to) => {
      fs.writeFileSync(to, 'Independent snapshot', { flag: 'wx' });
      throw Object.assign(new Error('hardlink unavailable'), { code: 'EPERM' });
    };
    require(process.argv[1]).main(process.argv.slice(2));`;
  const result = spawnSync(process.execPath, ['-e', code, path.join(repo, 'writers/document-writer.js'), 'write',
    '--project-root', f.project, '--kind', 'spec', '--relative-path', file, '--change-kind', 'major'],
  { input: original.replace('"revision": 1', '"revision": 2'), encoding: 'utf8', env: f.env, windowsHide: true });
  assert.equal(result.status, 1, result.stderr);
  assert.equal(JSON.parse(result.stderr).error.code, 'EEXIST');
  assert.equal(f.read(snapshot), 'Independent snapshot');
  assert.equal(f.read(file), original);
});

test('a legacy document has one successor without becoming executable or rewriting its file', t => {
  const f = fixture(t);
  const legacy = legacySpec('SPEC-0001');
  f.write('.emeth/specs/SPEC-0001-original/SPEC.md', legacy);
  f.write('.emeth/specs/SPEC-0002-independent/SPEC.md', legacySpec('SPEC-0002'));
  assert.throws(() => resolveContract(f.project, 'SPEC-0001'), error => error.code === 'contract-id-invalid');
  assert.equal(create(f, { status: 'draft', supersedes: ['SPEC-0001'] }).status, 0);
  assert.throws(() => resolveContract(f.project, 'SPEC-0001'), error => error.code === 'contract-id-invalid');
  assert.throws(() => resolveContract(f.project, 'DESIGN-0001'), error => error.code === 'contract-not-ready');
  assert.throws(() => resolveContract(f.project, 'SPEC-0002'), error => error.code === 'contract-id-invalid');
  const conflicting = create(f, { id: 'DESIGN-0002', supersedes: ['SPEC-0001'] });
  assert.equal(conflicting.value.error.code, 'contract-successor-conflict');
  const index = buildProjectIndex({ id: '11111111-1111-4111-8111-111111111111', root: f.project }).publicIndex;
  assert.equal(index.designs[0].status, 'draft');
  assert.equal(index.specs.find(record => record.id === 'SPEC-0001').status, 'superseded');
  assert.equal(index.specs.find(record => record.id === 'SPEC-0001').superseded_by, 'DESIGN-0001');
  assert.equal(f.read('.emeth/specs/SPEC-0001-original/SPEC.md'), legacy);
  assert.equal(create(f, { id: 'DESIGN-0002', supersedes: ['DESIGN-0001'] }).status, 0);
  const cycle = spawnSync(process.execPath, [path.join(repo, 'writers/document-writer.js'), 'patch',
    '--project-root', f.project, '--id', 'DESIGN-0001', '--change-kind', 'operational'], {
    input: JSON.stringify({ edits: [{ old: '"supersedes": [\n    "SPEC-0001"\n  ]', new: '"supersedes": ["SPEC-0001", "DESIGN-0002"]' }] }),
    encoding: 'utf8', env: f.env, windowsHide: true,
  });
  assert.equal(JSON.parse(cycle.stderr).error.code, 'contract-successor-cycle');
  assert.equal(resolveContract(f.project, 'DESIGN-0002').id, 'DESIGN-0002');
});

test('interrupted conversation publication blocks retrieval and survey until recovery, preserving external edits', t => {
  const f = fixture(t);
  recording.ensureMemory(f.project);
  const originalWrite = storage.atomicWrite;
  storage.atomicWrite = (file, text) => { if (file.endsWith('extra.md')) throw new Error('simulated interruption'); originalWrite(file, text); };
  try {
    assert.throws(() => recording.patch(f.project, {}, { documents: [
      { document: 'context', edits: [{ id: 'AM-a', expected: null, text: section('AM-a', 'First file.') }] },
      { document: 'extra', path: 'extra.md', kind: 'context', edits: [{ id: 'AM-b', expected: null, text: section('AM-b', 'Second file.') }] },
    ] }), /simulated interruption/);
  } finally { storage.atomicWrite = originalWrite; }
  assert.throws(() => memory.loadRecords(f.project), error => error.code === 'memory-record-pending');
  assert.throws(() => workflow.begin(f.project, 'init'), error => error.code === 'memory-record-pending');
  f.write('docs/architecture/extra.md', 'External edit.');
  assert.throws(() => recording.ensureMemory(f.project), error => error.code === 'memory-target-changed');
  assert.equal(f.read('docs/architecture/extra.md'), 'External edit.');
  fs.unlinkSync(path.join(f.project, 'docs/architecture/extra.md'));
  recording.ensureMemory(f.project);
  const corpus = memory.loadRecords(f.project);
  assert.equal(corpus.byId.has('AM-a'), true);
  assert.equal(corpus.byId.has('AM-b'), true);
  assert.equal(corpus.state.manifest.git_checkpoint.revision, null);
  f.write('docs/architecture/.architecture-memory/manifest.json', JSON.stringify({ ...corpus.state.manifest, managed: false }));
  assert.throws(() => workflow.begin(f.project, 'update'), error => error.code === 'memory-not-initialized');
  assert.throws(() => recording.patch(f.project, { document: 'context' }, { edits: [{ id: 'AM-c', expected: null, text: section('AM-c', 'Disabled.') }] }), error => error.code === 'memory-disabled');
});
