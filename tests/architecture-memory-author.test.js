'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const A = require('../plugins/emeth-discipline/skills/architecture-memory/scripts/author.js');
const W = require('../plugins/emeth-discipline/skills/architecture-memory/scripts/workflow.js');
const M = require('../plugins/emeth-discipline/skills/architecture-memory/scripts/memory.js');
const S = require('../plugins/emeth-discipline/skills/architecture-memory/scripts/storage.js');

function fixture(t, options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'emeth-author-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, 'app.js'), 'console.log("app");\n');
  const run = (command, input, extra = {}) => A.run(root, command, input, { ...options, ...extra });
  const begin = W.begin(root, 'init', { language: 'ko', ...options });
  const read = (id) => run('read', { ids: [id] }).documents.flatMap(doc => doc.sections).find(section => section.id === id);
  const add = (document, title, body) => run('section', { document, title, body, confidence: 'confirmed', lifecycle: 'current' }).ids[0];
  const manifest = () => JSON.parse(fs.readFileSync(path.join(root, 'docs/architecture', W.MANIFEST), 'utf8'));
  const live = file => fs.readFileSync(path.join(root, 'docs/architecture', file), 'utf8');
  function baseline() {
    run('scaffold');
    add('system-context', '목적', '오프라인 현장 접수.');
    add('containers', '실행 단위', '| ID | 책임 |\n|---|---|\n| CNT-1 | 접수 저장 |\n| CNT-2 | 동기화 |');
    const context = add('context', '저장 조건', '망 점검 중에도 접수를 보존한다.');
    W.apply(root);
    return context;
  }
  return { root, run, begin, read, add, manifest, live, baseline };
}
function choice(f, current, overrides = {}) {
  return { title: '로컬 저장', status: 'accepted', date: 'unknown', body: '### 결정\n로컬 저장을 사용한다.\n\n### 근거\n망 점검 중 접수를 유지한다.',
    current: { id: current, expected: f.read(current).receipt, body: '접수 기록은 로컬에 보존한다.', confidence: 'confirmed', lifecycle: 'planned' }, ...overrides };
}

test('section creation and revision share live/draft contracts, preserve metadata and reject stale receipts', t => {
  const f = fixture(t);
  const id = f.baseline();
  const checkpoint = f.manifest().git_checkpoint;
  const first = f.read(id);
  const input = { document: 'context', id, expected: first.receipt, body: '새 조건.', confidence: 'proposed', lifecycle: 'planned' };
  assert.equal(f.run('section', input).target, 'live');
  assert.equal(f.read(id).confidence, 'proposed');
  assert.deepEqual(f.manifest().git_checkpoint, checkpoint);
  assert.throws(() => f.run('section', input), { code: 'memory-record-changed' });
  assert.throws(() => f.run('section', { document: 'context', title: '잘못된 링크', body: '조건', confidence: 'confirmed', lifecycle: 'current', links: ['AM-missing'] }), { code: 'memory-link-missing' });
  assert.equal(f.read(id).text.includes('새 조건.'), true);
});

test('section batches publish related changes together and reject a stale member without saving the others', t => {
  const f = fixture(t);
  const id = f.baseline();
  const newSection = { document: 'containers', title: '동기화 조건', body: '통신을 복구한 뒤 동기화한다.',
    confidence: 'confirmed', lifecycle: 'current' };
  const revision = { document: 'context', id, expected: f.read(id).receipt, body: '로컬 저장을 적용할 예정이다.',
    confidence: 'confirmed', lifecycle: 'planned' };
  const containers = f.live('02-containers.md');

  const result = f.run('section', { sections: [newSection, revision] });
  assert.equal(result.status, 'updated');
  assert.equal(f.read(result.ids[0]).text.includes(newSection.body), true);
  assert.equal(f.read(id).lifecycle, 'planned');

  const published = f.live('02-containers.md');
  assert.notEqual(published, containers);
  assert.throws(() => f.run('section', { sections: [newSection, revision] }), { code: 'memory-record-changed' });
  assert.equal(f.live('02-containers.md'), published);
});

test('one Markdown append publishes new sections and preserves the document on a title conflict', t => {
  const f = fixture(t);
  f.baseline();
  const markdown = '## 외부 운영\n\n**confirmed/current**\n\n야간에도 접수한다.\n\n## 동기화\n\n**unknown/current**\n\n동기화 시점은 미정이다.';
  const before = f.live('04-context.md');
  assert.throws(() => f.run('append', { document: 'context',
    markdown: markdown + '\n\n## 저장 조건\n\n**confirmed/current**\n\n기존 절.' }), { code: 'memory-author-invalid' });
  assert.equal(f.live('04-context.md'), before);
  const batch = f.run('append', { document: 'context', markdown });
  assert.equal(batch.ids.length, 2);
  assert.match(f.read(batch.ids[0]).text, /야간에도 접수한다/);
  assert.equal(f.read(batch.ids[1]).confidence, 'unknown');
});

test('component creation adds its file, registration and both indexes, preserving unrelated content', t => {
  const f = fixture(t);
  f.baseline();
  const context = f.live('04-context.md');
  const first = f.run('component', { title: '접수 저장소', container: 'CNT-1', reason: '저장 책임 분리', sections: [
    { title: '책임', body: '접수 기록 저장.', confidence: 'confirmed', lifecycle: 'planned' },
  ] });
  const second = f.run('component', { title: '동기화', container: 'CNT-2', reason: '연결 복구 시 전송' });
  const components = f.manifest().documents.filter(doc => doc.kind === 'component');
  assert.equal(components.length, 2);
  assert.equal(f.manifest().documents.filter(doc => doc.kind === 'component-index').length, 1);
  for (const doc of components) assert.ok(f.live('components/README.md').includes(path.posix.basename(doc.path)));
  assert.equal((f.live('README.md').match(/components\/README.md/g) || []).length, 1);
  assert.equal(f.live('04-context.md'), context);
  assert.notEqual(first.documents[0].id, second.documents[0].id);
  assert.match(f.live('components/README.md'), /CNT-1: 저장 책임 분리/);
  assert.throws(() => f.run('component', { title: '중복', container: 'CNT-1', reason: '중복 생성' }), { code: 'memory-author-invalid' });
  assert.throws(() => f.run('component', { title: '오류', container: 'CNT-999', reason: '없음' }), { code: 'memory-author-invalid' });
});

test('accepted ADR creation and supersession keep historical bodies and update current effects and indexes together', t => {
  const f = fixture(t);
  const current = f.baseline();
  const one = f.run('decision', choice(f, current));
  const old = one.documents.find(doc => doc.kind === 'decision');
  assert.equal(old.id, 'ADR-0001');
  const oldSections = M.sections(f.live(old.path)).sections;
  const firstCorpus = M.loadRecords(f.root);
  const firstHit = M.search(firstCorpus, { query: '로컬', history: true }).matches.find(hit => hit.document === old.id);
  assert.equal(firstHit.kind, 'decision');
  assert.equal(firstHit.lifecycle, 'historical');
  assert.deepEqual(firstHit.decision, { status: 'accepted', superseded_by: null });
  const firstRead = M.read(firstCorpus, { ids: [firstHit.id] });
  const seen = firstRead.documents.flatMap(doc => doc.sections.map(section => section.receipt));
  assert.ok(f.live('04-context.md').includes('(decisions/ADR-0001.md)'));
  const two = f.run('decision', choice(f, current, { title: '영속 큐', supersedes: old.id,
    body: '### 결정\n영속 큐를 사용한다.\n\n### 근거\n전송 재시도를 보장한다.',
    current: { id: current, expected: f.read(current).receipt, body: '접수 기록은 영속 큐에 보존한다.', confidence: 'confirmed', lifecycle: 'planned' },
  }));
  const next = two.documents.find(doc => doc.kind === 'decision');
  assert.equal(next.id, 'ADR-0002');
  assert.deepEqual(M.sections(f.live(old.path)).sections.map(x => x.text), oldSections.map(x => x.text));
  assert.match(f.live(old.path), /Status: superseded/);
  assert.match(f.live(old.path), /Superseded by: ADR-0002/);
  assert.match(f.live(next.path), /Supersedes: ADR-0001/);
  assert.match(f.live('decisions/README.md'), /ADR-0001.*superseded/);
  assert.match(f.live('decisions/README.md'), /ADR-0002.*accepted/);
  assert.ok(f.live('04-context.md').includes('(decisions/ADR-0002.md)'));
  const corpus = M.loadRecords(f.root);
  assert.ok(!M.search(corpus, { query: '로컬' }).matches.some(hit => hit.document === old.id));
  const oldHit = M.search(corpus, { query: '로컬', history: true }).matches.find(hit => hit.document === old.id);
  assert.equal(oldHit.decision.status, 'superseded');
  assert.equal(oldHit.decision.superseded_by.document, next.id);
  const refreshed = M.read(corpus, { ids: [oldHit.id], seen });
  assert.equal(refreshed.documents[0].decision.status, 'superseded');
  assert.match(refreshed.documents[0].sections[0].text, /로컬/);
  const successor = M.read(corpus, { ids: oldHit.decision.superseded_by.ids });
  assert.equal(successor.complete, true);
  const successorDoc = successor.documents.find(doc => doc.id === next.id);
  assert.deepEqual(successorDoc.decision, { status: 'accepted', superseded_by: null });
  assert.match(successorDoc.sections[0].text, /영속 큐/);
  const currentRead = M.read(corpus, { ids: [current] });
  assert.equal(currentRead.documents[0].kind, 'context');
  assert.equal(currentRead.documents[0].decision, undefined);
  assert.equal(currentRead.documents[0].sections[0].lifecycle, 'planned');
  assert.match(currentRead.documents[0].sections[0].text, /영속 큐/);
  const before = f.live('decisions/README.md');
  assert.throws(() => f.run('decision', choice(f, current, { title: '중복 대체', supersedes: old.id })), { code: 'memory-author-invalid' });
  assert.equal(f.live('decisions/README.md'), before);
});

for (const target of ['draft', 'live']) test(`interrupted ${target} publication resumes the same allocation and preserves conflicts`, t => {
  const f = fixture(t);
  if (target === 'live') f.baseline(); else f.run('scaffold');
  const directory = target === 'draft' ? f.begin.draft : path.join(f.root, 'docs/architecture');
  const originalWrite = S.atomicWrite;
  let written;
  S.atomicWrite = (file, text) => {
    originalWrite(file, text);
    if (file.endsWith('.md') && !written) { written = file; throw new Error('Interrupted authoring'); }
  };
  try {
    assert.throws(() => f.run('document', { kind: 'context', title: '복구 대상' }), /Interrupted authoring/);
  } finally { S.atomicWrite = originalWrite; }
  const saved = fs.readFileSync(written, 'utf8');
  fs.appendFileSync(written, '\nExternal edit.\n');
  assert.throws(() => f.run('recover'), { code: 'memory-target-changed' });
  assert.match(fs.readFileSync(written, 'utf8'), /External edit/);
  if (target === 'draft') assert.throws(() => W.apply(f.root), { code: 'memory-record-pending' });
  fs.writeFileSync(written, saved);
  assert.equal(f.run('recover').status, 'resumed');
  assert.equal(f.run('recover').status, 'no-op');
  const manifest = JSON.parse(fs.readFileSync(path.join(directory, W.MANIFEST), 'utf8'));
  assert.equal(manifest.documents.filter(doc => doc.path === path.relative(directory, written).split(path.sep).join('/')).length, 1);
});

test('link-only decisions and body-less moves preserve Markdown indentation and header spacing', t => {
  const f = fixture(t);
  const id = f.baseline();
  const file = path.join(f.root, 'docs/architecture/04-context.md');
  const original = f.read(id).text.replace('\n<!--', '\n\n\n<!--').replace('망 점검 중에도 접수를 보존한다.', '    example();');
  fs.writeFileSync(file, f.live('04-context.md').replace(f.read(id).text, original));
  f.run('decision', choice(f, id, { current: { id, expected: f.read(id).receipt } }));
  const linked = original + '\n\n[ADR-0001](decisions/ADR-0001.md)';
  assert.equal(f.read(id).text, linked);
  f.run('reorganize', { revision: M.loadRecords(f.root).revision,
    sections: [{ document: 'containers', id, expected: f.read(id).receipt }] });
  assert.equal(f.read(id).text, linked);
});

test('slugged component and extra context documents preserve manifest schema, canonical selection and scaffold indexes', t => {
  const f = fixture(t);
  f.baseline();
  const storage = f.run('component', { title: '접수 저장소', container: 'CNT-1', slug: 'storage', reason: '저장 경계 분리', sections: [
    { title: '저장 계약', body: '로컬 파일에 원자적으로 저장한다.', confidence: 'confirmed', lifecycle: 'current' },
  ] });
  const sync = f.run('component', { title: '동기화 워커', container: 'CNT-1', slug: 'sync', reason: '전송 경계 분리' });
  assert.equal(storage.documents[0].path, 'components/CNT-1-storage.md');
  assert.equal(sync.documents[0].path, 'components/CNT-1-sync.md');
  assert.throws(() => f.run('component', { title: '충돌', container: 'CNT-1', slug: 'Storage', reason: '대소문자 충돌' }), { code: 'memory-author-invalid' });
  assert.throws(() => f.run('component', { title: '잘못된 슬러그', container: 'CNT-1', slug: '../bad', reason: '경로 탈출' }), { code: 'memory-author-invalid' });

  const extra = f.run('document', { kind: 'context', title: '도메인 운영 규칙', slug: 'domain-ops', sections: [
    { title: '점검 규칙', body: '점검 시간에는 오프라인 접수를 유지한다.', confidence: 'confirmed', lifecycle: 'current' },
  ] });
  assert.equal(extra.documents[0].id, 'context-domain-ops');
  assert.equal(extra.documents[0].path, 'context/domain-ops.md');

  const appended = f.run('append', { document: 'context', markdown: '## 야간 근무\n\n**confirmed/current**\n\n야간에도 동일 규칙을 적용한다.' });
  assert.match(f.live('04-context.md'), /야간에도 동일 규칙/);
  assert.equal(M.loadRecords(f.root).byId.get(appended.ids[0]).path, 'docs/architecture/04-context.md');

  assert.doesNotThrow(() => f.run('scaffold'));
  assert.match(f.live('README.md'), /\[도메인 운영 규칙\]\(context\/domain-ops\.md\)/);
  assert.equal(M.loadRecords(f.root).state.manifest.documents.some(doc => doc.path === 'context/domain-ops.md'), true);
});

test('decision supports readable slugs and link-only current references while rejecting historical targets', t => {
  const f = fixture(t);
  const current = f.baseline();
  const beforeBody = f.read(current).text;
  const first = f.run('decision', {
    title: '로컬 저장 채택',
    slug: 'local-storage',
    status: 'accepted',
    date: '2026-12-07',
    body: '### 결정\n로컬 저장을 채택한다.\n\n### 대안\n메모리 전용 저장은 정전 시 유실된다.',
    current: { id: current, expected: f.read(current).receipt },
  });
  const adr1 = first.documents.find(doc => doc.kind === 'decision');
  assert.equal(adr1.id, 'ADR-0001');
  assert.equal(adr1.path, 'decisions/ADR-0001-local-storage.md');
  assert.match(f.live('04-context.md'), /망 점검 중에도 접수를 보존한다\./);
  assert.match(f.live('04-context.md'), /\[ADR-0001\]\(decisions\/ADR-0001-local-storage\.md\)/);
  assert.equal(f.read(current).lifecycle, 'current');
  assert.notEqual(f.read(current).text, beforeBody);

  const second = f.run('decision', {
    title: '영속 큐 전환',
    slug: 'durable-queue',
    status: 'accepted',
    supersedes: adr1.id,
    body: '### 결정\n영속 큐로 전환한다.',
    current: { id: current, expected: f.read(current).receipt },
  });
  const adr2 = second.documents.find(doc => doc.kind === 'decision');
  assert.equal(adr2.path, 'decisions/ADR-0002-durable-queue.md');
  assert.match(f.live(adr1.path), /Status: superseded/);
  assert.match(f.live(adr1.path), /Superseded by: ADR-0002/);
  assert.match(f.live('decisions/README.md'), /ADR-0001-local-storage\.md.*superseded/);
  assert.match(f.live('decisions/README.md'), /ADR-0002-durable-queue\.md.*accepted/);

  const historical = f.run('section', { document: 'context', title: '옛 규칙', body: '폐기된 규칙.', confidence: 'confirmed', lifecycle: 'historical' }).ids[0];
  assert.throws(() => f.run('decision', choice(f, historical)), { code: 'memory-author-invalid' });
  assert.throws(() => f.run('decision', {
    title: '오류 결정', status: 'accepted', body: '이유',
    current: { id: historical, expected: f.read(historical).receipt },
  }), { code: 'memory-author-invalid' });
  assert.throws(() => f.run('decision', {
    title: '본문 누락', status: 'accepted', body: '이유',
    current: { id: current, expected: f.read(current).receipt, lifecycle: 'planned' },
  }), { code: 'memory-author-invalid' });
});
