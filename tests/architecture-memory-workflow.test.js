'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { spawnSync } = require('node:child_process');
const W = require('../plugins/emeth-discipline/skills/architecture-memory/scripts/workflow.js');
const { loadRecords } = require('../plugins/emeth-discipline/skills/architecture-memory/scripts/memory.js');
const { connectionStatus, notice } = require('../plugins/emeth-discipline/lib/architecture-memory.js');

function fixture(t, gitEnabled = true) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'emeth-memory-workflow-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  function git(...args) {
    const run = spawnSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout.trim();
  }
  function write(file, content) { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), content); }
  write('src/server.js', 'const store = "memory";\n');
  if (gitEnabled) {
    git('init', '-q'); git('config', 'user.email', 'test@example.invalid'); git('config', 'user.name', 'Fixture');
    git('add', '.'); git('commit', '-qm', 'baseline');
  }
  const manifest = () => JSON.parse(fs.readFileSync(path.join(root, 'docs/architecture/.architecture-memory/manifest.json'), 'utf8'));
  return { root, git, write, manifest };
}
function fill(begin, transform = (text) => text) {
  for (const [id, , file] of W.BASE) {
    const target = path.join(begin.draft, file);
    if (!fs.existsSync(target)) {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, transform(`# ${id}\n\n## ${id}\n<!-- am: {"id":"AM-${id}"} -->\n\n**confirmed/current**\n\nObserved baseline from the captured source.\n`));
    }
  }
}
function initialize(f) { const begun = W.begin(f.root, 'init', { language: 'ko' }); fill(begun); W.apply(f.root); return begun; }

test('init freezes committed evidence while preserving uncommitted code and publishes readiness last', (t) => {
  const f = fixture(t);
  const head = f.git('rev-parse', 'HEAD');
  f.write('src/server.js', 'const store = "uncommitted-database";\n');
  const begun = W.begin(f.root, 'init', { language: 'ko' });
  assert.equal(notice({ cwd: f.root, session_id: 'init' }, { dataRoot: path.join(f.root, 'hook-data') }), '');
  assert.equal(fs.existsSync(path.join(f.root, 'docs/architecture/.architecture-memory/manifest.json')), false);
  const evidence = W.source(f.root, { path: 'src/server.js' });
  assert.match(evidence.text, /"memory"/);
  assert.doesNotMatch(evidence.text, /uncommitted/);
  assert.equal(evidence.source_revision, head);
  assert.throws(() => W.apply(f.root), { code: 'memory-baseline-incomplete' });
  assert.equal(notice({ cwd: f.root, session_id: 'init' }, { dataRoot: path.join(f.root, 'hook-data') }), '');
  fill(begun);
  assert.equal(W.apply(f.root).status, 'applied');
  assert.equal(f.manifest().git_checkpoint.revision, head);
  assert.match(notice({ cwd: f.root, session_id: 'init' }, { dataRoot: path.join(f.root, 'hook-data') }), /connected at "docs\/architecture"/);
  assert.equal(fs.existsSync(path.join(f.root, '.emeth/architecture.json')), false);
  assert.equal(W.begin(f.root, 'init').status, 'current');
  assert.match(fs.readFileSync(path.join(f.root, 'src/server.js'), 'utf8'), /uncommitted-database/);
});

test('no-commit init detects source drift and later update seeds the first committed snapshot', (t) => {
  const f = fixture(t, false);
  const begun = W.begin(f.root, 'init');
  W.source(f.root, { path: 'src/server.js' });
  fill(begun);
  f.write('src/server.js', 'const store = "changed";\n');
  assert.throws(() => W.apply(f.root), { code: 'memory-source-changed' });
  f.write('src/server.js', 'const store = "memory";\n');
  W.apply(f.root);
  assert.equal(f.manifest().git_checkpoint.revision, null);
  f.git('init', '-q'); f.git('config', 'user.email', 'test@example.invalid'); f.git('config', 'user.name', 'Fixture');
  f.git('add', 'src'); f.git('commit', '-qm', 'first source commit');
  const update = W.begin(f.root, 'update');
  assert.equal(update.pending_changes, 1);
  W.classify(f.root, { prefix: 'src/', effect: 'none', reason: 'The baseline already records this unchanged source.' });
  W.apply(f.root);
  assert.equal(f.manifest().git_checkpoint.revision, f.git('rev-parse', 'HEAD'));
});

test('update uses captured commits despite dirty code; classifications survive retry', (t) => {
  const f = fixture(t);
  initialize(f);
  f.write('src/server.js', 'const store = "database";\n');
  f.git('add', 'src'); f.git('commit', '-qm', 'persistent storage');
  const head = f.git('rev-parse', 'HEAD');
  f.write('src/server.js', 'const store = "experimental";\n');
  const begun = W.begin(f.root, 'update');
  assert.match(W.source(f.root, { path: 'src/server.js', diff: true }).text, /database/);
  assert.doesNotMatch(W.source(f.root, { path: 'src/server.js' }).text, /experimental/);
  assert.throws(() => W.apply(f.root), { code: 'memory-unclassified' });
  W.classify(f.root, { path: 'src/server.js', effect: 'architecture', reason: 'Storage unit changed; update containers.' });
  assert.equal(W.begin(f.root, 'update').pending_changes, 0);
  fs.appendFileSync(path.join(begun.draft, '02-containers.md'), '\nStorage is now a database.\n');
  W.apply(f.root);
  assert.equal(f.manifest().git_checkpoint.revision, head);
  assert.match(fs.readFileSync(path.join(f.root, 'src/server.js'), 'utf8'), /experimental/);
});

test('partial publication resumes without reclassification and preserves the old checkpoint until its write', (t) => {
  const f = fixture(t);
  initialize(f);
  const base = f.manifest().git_checkpoint.revision;
  f.write('src/server.js', 'const store = "database";\n'); f.git('add', 'src'); f.git('commit', '-qm', 'changed');
  const begun = W.begin(f.root, 'update');
  W.classify(f.root, { prefix: 'src/', effect: 'architecture', reason: 'New store.' });
  fs.appendFileSync(path.join(begun.draft, '02-containers.md'), '\nNew storage.\n');
  fs.appendFileSync(path.join(begun.draft, '04-context.md'), '\nNew operating implication.\n');
  assert.throws(() => W.apply(f.root, { afterWrite() { throw new Error('simulated interruption'); } }), /simulated interruption/);
  assert.equal(f.manifest().git_checkpoint.revision, base);
  assert.throws(() => loadRecords(f.root), { code: 'memory-applying' });
  assert.equal(connectionStatus(f.root).status, 'unavailable');
  assert.equal(W.begin(f.root, 'update').status, 'applying');
  assert.equal(W.apply(f.root).status, 'applied');
  assert.equal(f.manifest().git_checkpoint.revision, f.git('rev-parse', 'HEAD'));
  assert.match(fs.readFileSync(path.join(f.root, 'docs/architecture/04-context.md'), 'utf8'), /New operating implication/);
});

test('foreign edits are preserved both before publication and during interrupted work', (t) => {
  const f = fixture(t);
  initialize(f);
  f.write('src/server.js', 'const store = "new";\n'); f.git('add', 'src'); f.git('commit', '-qm', 'changed');
  const begun = W.begin(f.root, 'update');
  W.classify(f.root, { prefix: 'src/', effect: 'architecture', reason: 'Changed.' });
  const live = path.join(f.root, 'docs/architecture/04-context.md');
  const before = fs.readFileSync(live, 'utf8');
  fs.appendFileSync(path.join(begun.draft, '04-context.md'), '\nPrepared context.\n');
  fs.appendFileSync(live, '\nConcurrent user edit.\n');
  assert.throws(() => W.apply(f.root), { code: 'memory-target-changed' });
  assert.match(fs.readFileSync(live, 'utf8'), /Concurrent user edit/);
  fs.writeFileSync(live, before);
  assert.throws(() => W.apply(f.root, { afterWrite() { throw new Error('interrupted'); } }), /interrupted/);
  fs.appendFileSync(live, '\nLater user edit.\n');
  assert.throws(() => W.apply(f.root), { code: 'memory-target-changed' });
  assert.match(fs.readFileSync(live, 'utf8'), /Later user edit/);
});

test('the session notice reports commits made after the Memory Git checkpoint', (t) => {
  const f = fixture(t);
  const dataRoot = path.join(f.root, '.test-hook-data');
  const event = { cwd: f.root, session_id: 's1', hook_event_name: 'SessionStart', source: 'startup' };
  initialize(f);
  assert.doesNotMatch(notice(event, { dataRoot }), /architecture-memory-manage/);
  f.write('src/server.js', 'const store = "database";\n');
  f.git('add', 'src/server.js'); f.git('commit', '-qm', 'database');
  assert.match(notice(event, { dataRoot }), /architecture-memory-manage/);
});

test('CLI apply returns bounded warnings on publication and retry', t => {
  const f = fixture(t);
  const begun = W.begin(f.root, 'init');
  fill(begun, text => text + '[missing](#' + 'x'.repeat(12500) + ')\n');
  function apply() {
    const result = spawnSync(process.execPath, [require.resolve('../plugins/emeth-discipline/skills/architecture-memory/scripts/workflow.js'),
      'apply', '--project-root', f.root], { encoding: 'utf8', windowsHide: true });
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.length < 12000);
    return JSON.parse(result.stdout);
  }
  const result = apply();
  assert.equal(result.status, 'applied');
  assert.equal(result.warning_count, W.BASE.length);
  assert.ok(result.warnings.length);
  assert.deepEqual(apply(), result);
});

test('apply evaluates warnings against the captured commit snapshot and supports cross-document moves in drafts', (t) => {
  const f = fixture(t);
  const A = require('../plugins/emeth-discipline/skills/architecture-memory/scripts/author.js');
  initialize(f);
  f.write('src/server.js', 'const store = "database";\n');
  f.git('add', 'src/server.js'); f.git('commit', '-qm', 'update server');

  f.write('docs/architecture/asset.txt', 'asset');
  f.git('add', '-f', 'docs/architecture/asset.txt'); f.git('commit', '-qm', 'track asset');
  const begun = W.begin(f.root, 'update');
  W.classify(f.root, { path: 'src/server.js', effect: 'architecture', reason: 'Move storage detail.' });

  // Dirty the working tree: delete committed file and add uncommitted file.
  fs.unlinkSync(path.join(f.root, 'src/server.js'));
  f.write('src/uncommitted-only.js', 'export const x = 1;\n');

  const extra = A.run(f.root, 'document', { kind: 'context', title: '저장 세부', slug: 'storage' }).documents[0];
  const rev = A.run(f.root, 'read', { ids: ['AM-context'] });
  const section = rev.documents.flatMap(doc => doc.sections).find(item => item.id === 'AM-context');
  A.run(f.root, 'reorganize', {
    revision: rev.revision,
    sections: [{
      document: extra.id,
      id: section.id,
      expected: section.receipt,
      paths: ['src', 'src/server.js', 'src/uncommitted-only.js'],
      body: '스냅샷 확인 [코드](../../../src/server.js) [asset](../asset.txt) [root](../../..) [outside](../../../../absent.md) [누락 앵커](#missing-heading).',
    }],
  });

  const applied = W.apply(f.root);
  assert.equal(applied.status, 'applied');
  assert.equal(fs.readFileSync(path.join(f.root, 'docs/architecture/context/storage.md'), 'utf8').includes('AM-context'), true);
  assert.equal(fs.readFileSync(path.join(f.root, 'docs/architecture/04-context.md'), 'utf8').includes('AM-context'), false);
  assert.equal(applied.warnings.some(w => w.code === 'broken-link'), false);
  assert.equal(applied.warnings.some(w => w.scope === 'src' || w.scope === 'src/server.js'), false);
  assert.equal(applied.warnings.some(w => w.code === 'missing-path' && w.scope === 'src/uncommitted-only.js'), true);
  assert.equal(applied.warnings.some(w => w.code === 'broken-anchor' && w.target === '#missing-heading'), true);
});
