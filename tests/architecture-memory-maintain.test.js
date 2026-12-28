'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const A = require('../plugins/emeth-discipline/skills/architecture-memory/scripts/author.js');
const M = require('../plugins/emeth-discipline/skills/architecture-memory/scripts/memory.js');
const R = require('../plugins/emeth-discipline/skills/architecture-memory/scripts/record.js');
const W = require('../plugins/emeth-discipline/skills/architecture-memory/scripts/workflow.js');
const scripts = path.resolve(__dirname, '../plugins/emeth-discipline/skills/architecture-memory/scripts');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'emeth-maintain-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  R.ensureMemory(root, { language: 'ko' });
  const directory = path.join(root, 'docs/architecture');
  const run = (command, input) => A.run(root, command, input);
  function cli(file, command, input, flags = []) {
    const result = spawnSync(process.execPath, [path.join(scripts, file), command, '--project-root', root, ...flags], {
      input: input === undefined ? undefined : JSON.stringify(input), encoding: 'utf8', windowsHide: true,
    });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  }
  const load = () => M.loadRecords(root);
  const read = id => run('read', { ids: [id] }).documents.flatMap(doc => doc.sections).find(section => section.id === id);
  const add = (title, body, fields = {}) => run('section', { document: 'context', title, body,
    confidence: 'confirmed', lifecycle: 'current', ...fields }).ids[0];
  function snapshot() {
    const manifestText = fs.readFileSync(path.join(directory, W.MANIFEST), 'utf8');
    const manifest = JSON.parse(manifestText);
    return [manifestText, ...manifest.documents.map(doc => fs.readFileSync(path.join(directory, doc.path), 'utf8'))];
  }
  function query(question) {
    const found = cli('memory.js', 'search', undefined, ['--query', question, '--limit', '1']);
    assert.equal(found.matches.length, 1, question);
    const page = cli('memory.js', 'read', undefined,
      ['--id', found.matches[0].id, '--revision', found.revision, '--max-chars', '6000']);
    assert.equal(page.complete, true);
    const texts = page.documents.flatMap(doc => [doc.intro, ...doc.sections.map(section => section.text)]);
    return { id: found.matches[0].id, text: texts.join('\n'), chars: texts.reduce((size, text) => size + text.length, 0) };
  }
  return { directory, run, cli, load, read, add, snapshot, query };
}

test('consolidation rejects missed incoming prerequisites, preserves old direct reads and removes the duplicate from default search', t => {
  const f = fixture(t);
  const canonical = f.add('정전 보관 원칙', '정전 후에도 접수 기록을 보존한다. 근거: 현장 운영 규정.', { terms: ['정전'] });
  const duplicate = f.add('정전 보관의 반복 설명', '정전 후에도 접수 기록을 보존한다. 근거: 현장 운영 규정.', { terms: ['정전'] });
  const caller = f.add('단말 운영', '정전 보관 원칙에 따라 현장 접수를 보존한다.', { links: [duplicate] });
  const before = f.snapshot();
  const redirect = { id: duplicate, expected: f.read(duplicate).receipt, to: [canonical] };
  assert.throws(() => f.run('reorganize', { revision: f.load().revision, redirects: [redirect] }), /Update required links/);
  assert.deepEqual(f.snapshot(), before);
  f.cli('author.js', 'reorganize', { revision: f.load().revision,
    sections: [{ document: 'context', id: caller, expected: f.read(caller).receipt,
      body: '정전 보관 원칙에 따라 현장 접수를 보존한다.', links: [canonical] }], redirects: [redirect] });
  const found = f.cli('memory.js', 'search', undefined, ['--query', '정전', '--limit', '50']);
  assert.ok(found.matches.some(item => item.id === canonical));
  assert.ok(!found.matches.some(item => item.id === duplicate));
  assert.equal(f.read(duplicate).lifecycle, 'historical');
  const old = f.cli('memory.js', 'read', undefined, ['--id', duplicate]);
  assert.match(JSON.stringify(old), /정전 후에도 접수 기록을 보존/);
  assert.equal(f.read(caller).text.includes(duplicate), false);
});

test('shortening preserves unresolved differences, status, source preamble and document verification fields', t => {
  const f = fixture(t);
  const id = f.add('전송 계획의 미확인 차이', '운영팀은 30일 보관을 요청했다. 운영팀의 요청은 30일 보관이다.\n'
    + '보안팀은 7일 보관을 요청했다. 두 요청의 차이는 미해결이다.\n근거: 운영팀과 보안팀 회의 기록.',
    { confidence: 'unknown', lifecycle: 'planned', terms: ['보관 요청'] });
  const manifestPath = path.join(f.directory, W.MANIFEST);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.git_checkpoint = { revision: 'a'.repeat(40), branch_at_check: 'main', checked_at: '2026-10-01T00:00:00.000Z' };
  manifest.documents[0].verified_at = '2026-10-01T00:00:00.000Z';
  manifest.documents[0].source_revision = 'a'.repeat(40);
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));
  const before = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const input = { revision: f.load().revision, sections: [{ document: 'context', id, expected: f.read(id).receipt,
    body: '운영팀은 30일, 보안팀은 7일 보관을 요청했다. 차이는 미해결이다.\n근거: 운영팀과 보안팀 회의 기록.' }],
    introductions: [{ document: 'context', body: '# 프로젝트 맥락\n\n기록한 주제만 포함한다. 코드베이스 전체를 분석한 상태는 아니다.' }] };
  f.cli('author.js', 'reorganize', input);
  const answer = f.query('보관 요청');
  for (const expected of [/운영팀은 30일/, /보안팀은 7일/, /미해결/, /회의 기록/, /unknown\/planned/, /코드베이스 전체를 분석한 상태는 아니다/]) assert.match(answer.text, expected);
  assert.deepEqual(JSON.parse(fs.readFileSync(manifestPath, 'utf8')), before);
  const saved = f.snapshot();
  assert.throws(() => f.run('reorganize', { revision: f.load().revision, sections: [{ ...input.sections[0], expected: f.read(id).receipt,
    confidence: 'confirmed', lifecycle: 'current' }] }), /preserves existing confidence/);
  assert.deepEqual(f.snapshot(), saved);
});

test('stale revisions, stale receipts and missing links reject an entire batch before publication; an empty batch is a no-op', t => {
  const f = fixture(t);
  const id = f.add('접수', '접수 원본을 보존한다.');
  const stale = f.load().revision;
  f.add('추가 조건', '접수의 출처를 보존한다.');
  const saved = f.snapshot();
  assert.throws(() => f.run('reorganize', { revision: stale, sections: [] }), { code: 'memory-changed' });
  assert.deepEqual(f.snapshot(), saved);
  const valid = { document: 'context', id, expected: f.read(id).receipt, body: '접수 원본을 보존한다.' };
  assert.throws(() => f.run('reorganize', { revision: f.load().revision, sections: [
    { document: 'context', ref: 'new', title: '새 절', body: '새 조건.', confidence: 'confirmed', lifecycle: 'current' },
    { ...valid, expected: 'stale' },
  ] }), { code: 'memory-record-changed' });
  assert.deepEqual(f.snapshot(), saved);
  assert.throws(() => f.run('reorganize', { revision: f.load().revision, sections: [{ ...valid, links: ['AM-absent'] }] }), { code: 'memory-link-missing' });
  assert.deepEqual(f.snapshot(), saved);
  assert.equal(f.cli('author.js', 'reorganize', { revision: f.load().revision }).status, 'no-op');
  assert.deepEqual(f.snapshot(), saved);
});

test('reorganize moves sections across documents with the same ID, leaves no tombstone and respects ADR immutability', t => {
  const f = fixture(t);
  const extra = f.run('document', { kind: 'context', title: '세부 운영', slug: 'ops' }).documents[0];
  const movedId = f.add('오프라인 저장 계약', '망 점검 중에도 로컬에 기록한다.', { terms: ['오프라인'] });
  const caller = f.add('현장 접수', '오프라인 저장 계약을 따른다.', { links: [movedId] });
  const oldReceipt = f.read(movedId).receipt;

  const outcome = f.cli('author.js', 'reorganize', {
    revision: f.load().revision,
    sections: [{ document: extra.id, id: movedId, expected: oldReceipt }],
  });
  assert.equal(outcome.status, 'updated');
  const moved = f.read(movedId);
  assert.equal(f.load().byId.get(movedId).path, 'docs/architecture/context/ops.md');
  assert.match(moved.text, /망 점검 중에도 로컬에 기록한다/);
  assert.notEqual(moved.receipt, oldReceipt);
  assert.equal(fs.readFileSync(path.join(f.directory, '04-context.md'), 'utf8').includes('## 오프라인 저장 계약'), false);
  assert.equal(f.load().records.some(record => record.document === 'context' && record.id === movedId), false);
  const resolved = f.cli('memory.js', 'read', undefined, ['--id', caller]);
  assert.equal(resolved.documents.flatMap(doc => doc.sections).some(section => section.id === movedId), true);
  assert.throws(() => f.run('reorganize', {
    revision: f.load().revision,
    sections: [{ document: 'context', id: movedId, expected: oldReceipt }],
  }), { code: 'memory-record-changed' });

  const adr = f.run('decision', { title: '저장 결정', status: 'accepted', body: '로컬 저장을 유지한다.', current: { id: caller, expected: f.read(caller).receipt } });
  const adrDoc = adr.documents.find(doc => doc.kind === 'decision');
  const adrRecord = f.load().records.find(item => item.document === adrDoc.id);
  const saved = f.snapshot();
  for (const [id, from, to] of [[adrRecord.id, adrDoc.id, extra.id], [movedId, extra.id, adrDoc.id]]) {
    const section = f.read(id);
    assert.throws(() => R.patch(path.resolve(f.directory, '../..'), {}, {
      moves: [{ id, from, to, expected: section.receipt, text: section.text }],
    }), /Preserve accepted ADR bodies/);
    assert.deepEqual(f.snapshot(), saved);
  }
  assert.throws(() => f.run('reorganize', {
    revision: f.load().revision,
    sections: [{ document: extra.id, id: adrRecord.id, expected: f.read(adrRecord.id).receipt }],
  }), /Preserve accepted ADR bodies/);
  assert.throws(() => f.run('reorganize', {
    revision: f.load().revision,
    sections: [{ document: adrDoc.id, id: movedId, expected: f.read(movedId).receipt }],
  }), /Preserve accepted ADR bodies/);
});
