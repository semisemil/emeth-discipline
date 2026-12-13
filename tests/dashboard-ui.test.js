'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { JSDOM } = require('jsdom');

const { dashboard, project, index, deferred } = require('./helpers/dashboard-page');
const core = require('../plugins/emeth-discipline/dashboard/assets/core.js');

const AVAILABLE_ID = '11111111-1111-4111-8111-111111111111';
const UNAVAILABLE_ID = '22222222-2222-4222-8222-222222222222';

const projects = [
  {
    id: UNAVAILABLE_ID,
    name: '같은 이름',
    root: 'C:\\gone\\same',
    availability: 'unavailable',
    counts: { active: null, blocked: null },
    diagnostic_count: 0,
    last_modified: null,
  },
  {
    id: AVAILABLE_ID,
    name: '같은 이름',
    root: 'C:\\work\\same',
    availability: 'available',
    counts: { active: 2, blocked: 1 },
    diagnostic_count: 1,
    last_modified: '2026-08-19T05:00:00.000Z',
  },
];

const indexFixture = {
  project: projects[1],
  issues: [
    {
      id: 'PL-0002', title: '검색 가능한 구현', type: 'task', status: 'doing', risk: 'high',
      current_summary: 'Glass 화면 구현 중', next_action: '키보드 계약 검증',
      updated_at: '2026-08-19T04:00:00.000Z', plan_ids: ['PLAN-0002'], spec_ids: ['SPEC-0005'],
      flow_signal_ids: ['issue:PL-0002:implementation-ready'],
    },
    {
      id: 'PL-0001', title: '중단 버그', type: 'bug', status: 'blocked', risk: 'critical',
      current_summary: 'API를 기다림', next_action: '연결 확인',
      updated_at: '2026-08-18T04:00:00.000Z', plan_ids: [], spec_ids: [],
      flow_signal_ids: ['issue:PL-0001:link-mismatch'],
    },
    {
      id: 'PL-0003', title: '완료 문서', type: 'documentation', status: 'resolved', risk: 'low',
      current_summary: '문서 완료', next_action: '없음', updated_at: '2026-08-17T04:00:00.000Z',
      plan_ids: [], spec_ids: [], flow_signal_ids: [],
    },
  ],
  plans: [{
    id: 'PLAN-0002', title: '통합 대시보드 기획', status: 'ready', related_issues: ['PL-0002'],
    linked_issue_ids: ['PL-0002'], relative_path: '.emeth/plan/PLAN-0002/PLAN.md',
    updated_at: '2026-08-18T05:00:00.000Z',
  }],
  specs: [{
    id: 'SPEC-0005', title: 'Pulse 화면 계약', status: 'ready', related_issues: ['PL-0002', 'PL-9999'],
    linked_issue_ids: ['PL-0002'], relative_path: '.emeth/specs/SPEC-0005/SPEC.md',
    updated_at: '2026-08-19T05:00:00.000Z', kind: 'feature', revision: 2,
  }, {
    id: 'SPEC-0006', title: '완료된 화면 계약', status: 'completed', related_issues: [],
    linked_issue_ids: [], relative_path: '.emeth/specs/SPEC-0006/SPEC.md',
    updated_at: '2026-08-18T06:00:00.000Z', kind: 'feature', revision: 1,
  }],
  flow_signals: [
    {
      signal: 'implementation-ready', target: { kind: 'issue', id: 'PL-0002' },
      observed: '연결된 Spec이 ready입니다.', next_action: '사용자가 승인한 구현 작업 여부를 확인합니다.',
    },
    {
      signal: 'link-mismatch', target: { kind: 'spec', id: 'SPEC-0005' },
      observed: 'Issue와 문서의 양방향 연결이 일치하지 않습니다.', next_action: '양쪽 원본 링크를 확인합니다.',
    },
  ],
  diagnostics: [{ code: 'record-invalid', message: '기록을 읽지 못했습니다.', relative_path: '.emeth/issues/bad.json' }],
  read_at: '2026-08-19T06:00:00.000Z',
};

const planKey = '[data-focus-key="documents:item:plan:PLAN-0002"]';
const specKey = '[data-focus-key="documents:item:spec:SPEC-0005"]';
const detail = (kind, id, body) => ({ kind, id, title: id, body, status: 'ready', relative_path: id + '.md' });
async function documentPage(t, routes = {}) {
  const initial = { ...indexFixture, read_at: 'initial' };
  const page = await dashboard(t, { projects: [projects[1]], routes: {
    [`/api/v1/projects/${AVAILABLE_ID}/index`]: initial,
    [`/api/v1/projects/${AVAILABLE_ID}/dashboard`]: { index: initial, projects: [projects[1]] },
    ...routes,
  } });
  page.click('[data-view="documents"]');
  page.click('[data-collection="documents"]');
  return page;
}
const documentRoute = (kind, id) => '/api/v1/projects/' + AVAILABLE_ID + '/documents/' + kind + '/' + id;

test('dashboard home opens project work without the inbox screen or requests', async t => {
  const selected = project('alpha', '첫 프로젝트');
  const page = await dashboard(t, { page: 'home', projects: [selected] });
  assert.equal(page.get('#view-title').textContent, '작업 현황');
  assert.equal(page.get('#current-project').textContent, selected.name);
  assert.equal(page.get('#tab-work').getAttribute('aria-selected'), 'true');
  assert.equal(page.get('#inbox-link, #inbox-template, #unread-count'), null);
  assert.ok(page.calls.some(call => call.url === '/api/v1/projects/alpha/index'));
  assert.ok(page.calls.every(call => call.url !== '/api/v1/inbox'));
});

test('project switches ignore delayed prior success and error through the actual app', async t => {
  for (const outcome of ['success', 'error']) {
    const page = await dashboard(t);
    const pending = deferred();
    page.routes['/api/v1/projects/beta/index'] = pending.promise;
    page.click('[data-project-id="beta"]');
    page.click('[data-project-id="alpha"]');
    await page.settle();
    pending.resolve(outcome === 'success' ? index(project('beta'), 'STALE-BETA') : { error: { message: 'STALE-ERROR' } });
    await page.settle();
    assert.match(page.get('#view-panel').textContent, /alpha/);
    assert.doesNotMatch(page.get('#view-panel').textContent + page.get('#status-stack').textContent, /STALE/);
    assert.equal(page.get('#current-project').textContent, 'alpha');
  }
});

test('late document response is cached for its own key without replacing selected detail', async t => {
  const plan = deferred(), spec = deferred();
  const page = await documentPage(t, { [documentRoute('plan', 'PLAN-0002')]: plan.promise, [documentRoute('spec', 'SPEC-0005')]: spec.promise });
  page.click(planKey); page.click(specKey);
  spec.resolve(detail('spec', 'SPEC-0005', 'CURRENT-SPEC')); await page.settle();
  plan.resolve(detail('plan', 'PLAN-0002', 'CACHED-PLAN')); await page.settle();
  assert.match(page.get('.document-detail').textContent, /CURRENT-SPEC/);
  assert.doesNotMatch(page.get('.document-detail').textContent, /CACHED-PLAN/);
  page.click(planKey); await page.settle();
  assert.match(page.get('.document-detail').textContent, /CACHED-PLAN/);
  assert.equal(page.calls.filter(call => call.url === documentRoute('plan', 'PLAN-0002')).length, 1);
});

test('Design Markdown renders links that reopen a supporting document and its overview', async t => {
  const id = 'DESIGN-0001';
  const directory = '.emeth/designs/DESIGN-0001-example/';
  const file = 'contracts/상세 설계.md';
  const design = { id, title: '설계 개요', status: 'ready', relative_path: directory + 'DESIGN.md' };
  const route = documentRoute('design', id);
  const routes = {
    ['/api/v1/projects/' + AVAILABLE_ID + '/index']: { ...indexFixture, designs: [design] },
    [route]: {
      ...design, kind: 'design', metadata: { documents: [file] },
      body: '[`상세 설계`](<' + file + '>)\n\n[미등록](unlisted.md)',
    },
    [route + '?' + new URLSearchParams({ file })]: {
      ...design, kind: 'design', metadata: { documents: [file] }, relative_path: directory + file,
      body: '# 계약\n\n[개요](../DESIGN.md)',
    },
  };
  const page = await documentPage(t, routes);
  page.click('[data-focus-key="documents:item:design:DESIGN-0001"]');
  await page.settle();
  const link = page.get('.markdown-body a');
  assert.equal(link.textContent, '상세 설계');
  assert.equal(page.document.querySelectorAll('.markdown-body a').length, 1);
  const destination = new URL(link.href);
  assert.equal(destination.pathname, '/dashboard');
  assert.equal(destination.searchParams.get('project'), AVAILABLE_ID);
  assert.equal(destination.searchParams.get('design'), id);
  assert.equal(destination.searchParams.get('file'), file);

  const detailPage = await dashboard(t, { projects: [projects[1]], query: destination.search, routes });
  assert.equal(detailPage.get('.markdown-body h1').textContent, '계약');
  assert.equal(detailPage.get('.document-path').textContent, directory + file);
  assert.equal(detailPage.get('[data-kind="design"]').getAttribute('aria-pressed'), 'true');
  const overview = new URL(detailPage.get('.markdown-body a').href);
  assert.equal(overview.searchParams.get('design'), id);
  assert.equal(overview.searchParams.has('file'), false);
  assert.equal(detailPage.get('.document-detail-header a').href, overview.href);
});

test('dashboard refresh stays on the active tab and restores the last Design file on return', async t => {
  const id = 'DESIGN-0001';
  const file = 'contracts/상세 설계.md';
  const directory = '.emeth/designs/DESIGN-0001-example/';
  const design = { id, title: '설계 개요', status: 'ready', relative_path: directory + 'DESIGN.md' };
  const indexRoute = `/api/v1/projects/${AVAILABLE_ID}/index`;
  const dashboardRoute = `/api/v1/projects/${AVAILABLE_ID}/dashboard`;
  const refreshRoute = dashboardRoute + '?refresh=1';
  const fileRoute = documentRoute('design', id) + '?' + new URLSearchParams({ file });
  const projectIndex = { ...indexFixture, designs: [design] };
  const fileDetail = {
    ...design, kind: 'design', metadata: { documents: [file] }, relative_path: directory + file,
    body: '# 최초 본문',
  };
  const page = await dashboard(t, {
    projects: [projects[1]], query: '?' + new URLSearchParams({ project: AVAILABLE_ID, design: id, file }),
    routes: { [indexRoute]: projectIndex, [refreshRoute]: { index: projectIndex, projects: [projects[1]] }, [fileRoute]: fileDetail },
  });
  const documentUrl = page.window.location.href;
  const fileReads = () => page.calls.filter(call => call.url === fileRoute).length;
  assert.equal(page.get('.markdown-body h1').textContent, '최초 본문');

  for (const [view, title] of [['flow', '수동 갱신 본문'], ['work', '정기 갱신 본문']]) {
    page.click(`[data-view="${view}"]`);
    const tabUrl = page.window.location.href;
    const readsBefore = fileReads();
    const callsBefore = page.calls.length;
    page.routes[fileRoute] = { ...fileDetail, body: '# ' + title };
    if (view === 'flow') {
      page.click('#refresh-button');
    } else {
      const updatedIndex = { ...projectIndex, read_at: '2026-08-19T06:30:00.000Z' };
      page.routes[dashboardRoute] = { index: updatedIndex, projects };
      page.intervals.find(interval => interval.delay === 30000).callback();
    }
    await page.settle();
    assert.deepEqual(page.calls.slice(callsBefore).map(call => call.url), [view === 'flow' ? refreshRoute : dashboardRoute]);
    if (view === 'work') assert.ok(page.get(`[data-project-id="${UNAVAILABLE_ID}"]`));
    assert.equal(page.get('[role="tab"][aria-selected="true"]').dataset.view, view);
    assert.equal(page.window.location.href, tabUrl);
    assert.equal(fileReads(), readsBefore);

    page.click('[data-view="documents"]');
    page.click('[data-collection="documents"]');
    await page.settle();
    assert.equal(page.get('.markdown-body h1').textContent, title);
    assert.equal(page.window.location.href, documentUrl);
    assert.equal(fileReads(), readsBefore + 1);
  }

  page.routes[refreshRoute] = page.routes[dashboardRoute];
  page.routes[fileRoute] = { ...fileDetail, body: '# 열린 문서 갱신' };
  const readsBefore = fileReads();
  page.click('#refresh-button');
  await page.settle();
  assert.equal(page.get('.markdown-body h1').textContent, '열린 문서 갱신');
  assert.equal(page.window.location.href, documentUrl);
  assert.equal(fileReads(), readsBefore + 1);
});

test('safe Markdown escapes HTML and only creates hardened HTTP links', () => {
  const rendered = core.renderMarkdown([
    '# 제목',
    '',
    '<script>alert(1)</script><img src=x onerror=alert(2)>',
    '',
    '[안전](https://example.com/path?a=1&b=2)',
    '[위험](javascript:alert(3))',
    '![외부 이미지](https://example.com/tracker.png)',
    '',
    '| 열 | 값 |',
    '| --- | --- |',
    '| `<b>` | **강조** |',
    '',
    '```html',
    '<iframe src="https://example.com"></iframe>',
    '```',
  ].join('\n'));

  const content = JSDOM.fragment(rendered);
  assert.equal(content.querySelector('h1').textContent, '제목');
  assert.ok(content.textContent.includes('<script>alert(1)</script>'));
  assert.equal(content.querySelector('script, img, iframe'), null);
  const link = content.querySelector('a');
  assert.equal(link.getAttribute('href'), 'https://example.com/path?a=1&b=2');
  assert.equal(link.target, '_blank');
  assert.ok(link.relList.contains('noopener'));
  assert.ok(link.relList.contains('noreferrer'));
  assert.ok([...content.querySelectorAll('a')].every(node => /^https?:/.test(node.getAttribute('href'))));
  assert.equal(content.querySelector('table code').textContent, '<b>');
  assert.ok(content.querySelector('pre code.language-html').textContent.startsWith('<iframe'));
});

test('dashboard controls keep keyboard focus, sort state and independent list visibility', async t => {
  const page = await dashboard(t, {
    projects, query: `?project=${UNAVAILABLE_ID}`,
    routes: {
      ['/api/v1/projects/' + AVAILABLE_ID + '/index']: indexFixture,
      [documentRoute('issue', 'PL-0002')]: { body: { milestones: [], criteria: [], evidence: [], events: [] } },
    },
  });
  assert.equal(page.get('[data-project-id][aria-selected="true"]').dataset.projectId, AVAILABLE_ID);
  page.change('#project-search', 'gone', 'input');
  assert.deepEqual([...page.document.querySelectorAll('[data-project-id]')].map(node => node.dataset.projectId), [UNAVAILABLE_ID]);
  page.change('#project-search', '', 'input');
  page.click('[data-view="documents"]');
  page.click('[data-collection="documents"]');
  const tabs = page.get('#view-tabs');
  assert.equal(tabs.getAttribute('role'), 'tablist');
  assert.equal(page.get('#status-stack').getAttribute('aria-live'), 'polite');
  page.get('[data-view="documents"]').focus();
  page.key(page.document.activeElement, 'ArrowLeft');
  assert.equal(page.document.activeElement.dataset.view, 'work');
  assert.equal(page.document.activeElement.getAttribute('aria-selected'), 'true');
  assert.equal(page.get('#' + page.document.activeElement.getAttribute('aria-controls')), page.get('#view-panel'));
  assert.equal(page.get('#issue-filters').hidden, true);
  page.click('.issue-filter-toggle');
  assert.equal(page.get('#issue-filters').hidden, false);
  for (const [key, value] of [['work:type', 'task'], ['work:status', 'doing'], ['work:risk', 'high']]) {
    const selector = `[data-focus-key="${key}"]`;
    page.get(selector).focus(); page.change(selector, value);
    assert.equal(page.document.activeElement, page.get(selector));
    assert.match(page.get('.issue-table').textContent, /검색 가능한 구현/);
    assert.doesNotMatch(page.get('.issue-table').textContent, /중단 버그/);
  }
  page.change('[data-focus-key="work:order"]', 'title-asc');
  assert.equal(page.get('[data-focus-key="work:order"]').value, 'title-asc');
  page.change('[data-focus-key="work:order"]', 'date-desc');
  assert.equal(page.get('[data-focus-key="work:order"]').value, 'date-desc');
  page.click('.issue-toggle');
  await page.settle();
  assert.match(page.get('.issue-detail').textContent, /구현 가능/);
  page.change('#global-search', 'Pulse 화면 계약', 'input');
  assert.match(page.get('.issue-table').textContent, /PL-0002/);
  page.change('#global-search', '', 'input');
  page.click('.clear-issue-filters');
  for (const key of ['type', 'status', 'risk']) assert.equal(page.get(`[data-focus-key="work:${key}"]`).value, 'all');
  page.click('[data-quick="blocked"]');
  assert.match(page.get('.issue-table').textContent, /PL-0001/);
  assert.doesNotMatch(page.get('.issue-table').textContent, /PL-0002|PL-0003/);
  page.click('[data-quick="completed-group"]');
  assert.match(page.get('.issue-table').textContent, /PL-0003/);
  assert.doesNotMatch(page.get('.issue-table').textContent, /PL-0001|PL-0002/);
  page.click('[data-focus-key="work:list-toggle"]');
  assert.equal(page.get('#work-list').hidden, true);
  page.click('[data-view="documents"]');
  page.click('[data-collection="documents"]');
  for (const [key, value] of [['documents:kind', 'spec'], ['documents:status', 'completed'], ['documents:sort', 'id-asc']]) {
    const selector = `[data-focus-key="${key}"]`;
    page.get(selector).focus(); page.change(selector, value);
    assert.equal(page.document.activeElement, page.get(selector));
  }
  assert.match(page.get('#document-list').textContent, /SPEC-0006/);
  assert.match(page.get('#document-list').textContent, /스펙/);
  assert.doesNotMatch(page.get('#document-list').textContent, /SPEC-0005|PLAN/);
  page.click('[data-focus-key="documents:list-toggle"]');
  assert.equal(page.get('#document-list').hidden, true);
  assert.equal(tabs.querySelector('[aria-selected="true"]').dataset.view, 'documents');
  assert.equal(page.get('[data-collection="documents"]').getAttribute('aria-pressed'), 'true');
  page.change('[data-focus-key="documents:status"]', 'ready');
  page.change('#global-search', 'PL-9999', 'input');
  assert.match(page.get('#document-list').textContent, /SPEC-0005/);
  assert.match(page.get('#document-list').textContent, /연결 확인 필요/);
  page.change('#global-search', '', 'input');
  page.click('[data-view="flow"]');
  assert.deepEqual([...page.document.querySelectorAll('.signal-name')].map(node => node.textContent), ['연결 확인 필요', '구현 가능']);
  page.click('#panel-toggle');
  assert.equal(page.get('#app-shell').classList.contains('project-panel-collapsed'), true);
  assert.equal(page.window.localStorage.getItem('emeth.dashboard.sidebar'), 'collapsed');
  page.click('.appearance-settings summary');
  assert.equal(page.get('#app-shell').classList.contains('project-panel-collapsed'), false);
});

test('issue reader follows filtered order, shows only applicable fields and keeps history on unchanged polls', async t => {
  const data = structuredClone(indexFixture);
  data.read_at = 'unchanged';
  Object.assign(data.issues[1], {
    blocker: '테스트 서버 중단', unblock_condition: '서버 재가동',
    current_summary: '**연결 확인**\n- API 대기\n- <img src=x>',
  });
  const route = documentRoute('issue', 'PL-0001');
  const body = {
    milestones: [{ status: 'done', summary: '분석' }, { status: 'blocked', summary: '통합' }],
    criteria: [{ text: '연결 성공' }],
    events: [
      { id: 'D1', at: '2026-08-01', kind: 'decision', effective: false, summary: '기존 결정' },
      { id: 'T1', at: '2026-08-03', kind: 'transition', from: 'doing', to: 'blocked', summary: '중단' },
    ],
    evidence: [
      { id: 'E1', observedAt: '2026-08-02', observation: '서버 오류', active: false },
      { id: 'E2', observedAt: '2026-08-04', observation: '로그 확인 '.repeat(50) },
    ],
  };
  const page = await dashboard(t, { projects: [projects[1]], routes: {
    [`/api/v1/projects/${AVAILABLE_ID}/index`]: data,
    [`/api/v1/projects/${AVAILABLE_ID}/dashboard`]: { projects, index: data },
    [route]: { body },
    [documentRoute('issue', 'PL-0003')]: { body: { events: [], evidence: [], criteria: [], milestones: [] } },
  } });
  assert.equal(page.get('.issue-row').dataset.issueId, 'PL-0002');
  assert.equal(page.get('#issue-PL-0001 .issue-preview').textContent, '테스트 서버 중단');
  assert.equal(page.calls.some(call => call.url === route), false);
  page.change('#global-search', '재가동', 'input');
  assert.equal(page.document.querySelectorAll('.issue-row').length, 1);
  page.click('.issue-toggle');
  await page.settle();
  assert.ok(page.get('[aria-label="다음 이슈"]').disabled);
  assert.match(page.get('.issue-detail').textContent, /막힌 이유테스트 서버 중단재개 조건서버 재가동/);
  assert.equal(page.get('.issue-text strong').textContent, '연결 확인');
  assert.equal(page.get('.issue-text img'), null);
  assert.match(page.get('.issue-progress').textContent, /1\/2 완료/);
  assert.equal(page.document.querySelectorAll('.issue-history > li').length, 3);
  page.click('.history-toggle');
  page.click('.history-entry summary');
  page.intervals.find(item => item.delay === 30000).callback();
  await page.settle();
  assert.equal(page.get('.history-entry').open, true);
  assert.equal(page.calls.filter(call => call.url === route).length, 1);
  assert.deepEqual([...page.document.querySelectorAll('.history-heading strong')].map(n => n.textContent),
    ['근거', '작업 중 → 보류', '효력 없는 근거', '이전 결정']);
  page.change('#global-search', '', 'input');
  page.click('[aria-label="다음 이슈"]');
  await page.settle();
  assert.equal(page.get('.issue-header h2').textContent, '완료 문서');
  assert.doesNotMatch(page.get('.issue-detail').textContent, /다음 행동|연결 문서|진행 기록|막힌 이유/);
  page.key(page.get('.issue-back'), 'ArrowUp');
  assert.equal(page.get('.issue-header h2').textContent, '중단 버그');
  page.key(page.get('.issue-back'), 'ArrowDown');
  assert.equal(page.get('.issue-header h2').textContent, '완료 문서');
  page.key(page.get('.issue-back'), 'Escape');
  assert.equal(page.get('.issue-detail'), null);
  assert.equal(page.document.activeElement, page.get('#issue-PL-0003 .issue-toggle'));
});

test('linked documents and flow targets return to the filtered issue and its reading position', async t => {
  const body = { milestones: [], criteria: [], evidence: [], events: [] };
  const page = await dashboard(t, { projects:[projects[1]], routes:{
    [`/api/v1/projects/${AVAILABLE_ID}/index`]: indexFixture,
    [documentRoute('issue', 'PL-0002')]: { body },
    [documentRoute('spec', 'SPEC-0005')]: detail('spec', 'SPEC-0005', '# SPEC-0005\n\n본문'),
  } });
  page.click('[data-quick="active"]');
  page.change('#global-search', 'Glass', 'input');
  page.click('.issue-toggle');
  await page.settle();
  page.click('.issue-links summary');
  page.get('.issue-detail').scrollTop = 160;
  const link = '[data-focus-key="work:link:SPEC-0005"]';
  page.click(link);
  await page.settle();
  assert.equal(page.get('.document-detail .markdown-body h1'), null);
  assert.equal(page.get('#global-search').value, '');
  page.click('.context-back');
  assert.equal(page.get('.issue-detail').scrollTop, 160);
  assert.equal(page.document.activeElement, page.get(link));
  assert.equal(page.get('#global-search').value, 'Glass');
  assert.equal(page.get('.issue-links').open, true);
  page.click('#tab-flow');
  page.click('[data-focus-key="flow:implementation-ready"]');
  page.click('.signal-target');
  assert.equal(page.get('.issue-detail').dataset.issueId, 'PL-0002');
  page.click('.context-back');
  assert.equal(page.document.activeElement, page.get('.signal-target'));
  page.click('#tab-work');
  assert.equal(page.get('[data-quick="active"]').getAttribute('aria-pressed'), 'true');
  assert.equal(page.get('#global-search').value, 'Glass');
  assert.equal(page.get('.issue-detail').scrollTop, 160);
});

test('mobile drawer traps Tab focus and Escape restores its opener', async t => {
  const page = await dashboard(t, { width: 390 });
  const menu = page.get('#menu-button'); menu.focus(); menu.click();
  assert.equal(page.get('#' + menu.getAttribute('aria-controls')), page.get('#project-panel'));
  const first = page.get('#project-panel a[href="/"]'), last = page.get('#panel-toggle');
  last.focus(); page.key(last, 'Tab'); assert.equal(page.document.activeElement, first);
  page.key(first, 'Tab', { shiftKey: true }); assert.equal(page.document.activeElement, last);
  page.key(last, 'Escape');
  assert.equal(page.document.activeElement, menu);
  assert.equal(page.get('#project-panel').inert, true);
  assert.equal(page.get('.workspace').hasAttribute('aria-hidden'), false);
});

test('project search accepts one keyboard match and clears the old project filters', async t => {
  const page = await dashboard(t);
  page.change('#global-search', 'alpha', 'input');
  page.click('[data-quick="blocked"]');
  page.click('#menu-button');
  assert.equal(page.document.activeElement, page.get('#project-search'));
  page.change('#project-search', 'beta', 'input');
  const enter = new page.window.KeyboardEvent('keydown', {key:'Enter', bubbles:true, cancelable:true});
  page.get('#project-search').dispatchEvent(enter);
  await page.settle();
  assert.ok(enter.defaultPrevented);
  assert.equal(page.get('#menu-button').getAttribute('aria-expanded'), 'false');
  assert.equal(page.get('#current-project').textContent, 'beta');
  assert.equal(page.get('#global-search').value, '');
  assert.equal(page.get('.issue-title').textContent, 'beta');
});

test('visible-page refresh, unavailable removal and Markdown rendering use real event handlers', async t => {
  const page = await documentPage(t, { [documentRoute('plan', 'PLAN-0002')]: detail('plan', 'PLAN-0002', '<img src=x onerror=alert(1)>\n\n```mermaid\ngraph LR\n A --> B\n```') });
  page.click(planKey); await page.settle();
  assert.equal(page.get('.markdown-body img'), null);
  assert.ok(page.get('.diagram .pele-flowchart .pele-node[data-id="A"]'));
  assert.ok(page.get('.diagram .pele-flowchart .pele-node[data-id="B"]'));
  const before = page.calls.length;
  assert.equal(page.intervals.find(interval => interval.delay === 30000).delay, 30000);
  page.intervals.find(interval => interval.delay === 30000).callback(); await page.settle();
  page.document.dispatchEvent(new page.window.Event('visibilitychange')); await page.settle();
  assert.deepEqual(page.calls.slice(before).map(call => call.url), Array(2).fill(`/api/v1/projects/${AVAILABLE_ID}/dashboard`));
  const gone = { ...project('gone'), availability: 'unavailable' };
  const removal = await dashboard(t, { projects: [gone] });
  removal.window.confirm = () => true;
  removal.routes['/api/v1/projects/gone'] = {};
  removal.routes['/api/v1/projects'] = { projects: [] };
  removal.click('.danger-button'); await removal.settle();
  assert.equal(removal.calls.find(call => call.method === 'DELETE').url, '/api/v1/projects/gone');
  assert.equal(removal.get('.project-option'), null);
  assert.ok(removal.get('#view-panel .empty-state p').textContent.trim());
});

test('Pele renders Korean sequence messages and styled subgraphs while retaining only invalid diagrams as source', async t => {
  const invalid = 'flowchart LR\n A[';
  const page = await documentPage(t, { [documentRoute('plan', 'PLAN-0002')]: detail('plan', 'PLAN-0002', [
    '```mermaid', 'flowchart LR', ' subgraph System[시스템]', ' A[저장] --> B[조회]', ' end',
    ' style A fill:#123456', '```',
    '```mermaid', invalid, '```',
    '```mermaid', 'sequenceDiagram', ' actor U as 작업자', ' participant A as 기존 불량 옵션 화면',
    ' U->>A: AOR 체크 편집 후 기존 설정 저장', ' A->>A: CurrentConfigInfo.DefectTypes에 보관', '```',
  ].join('\n')) });
  page.click(planKey); await page.settle();
  assert.equal(page.document.querySelectorAll('.diagram svg.pele').length, 2);
  assert.ok(page.get('.pele-flowchart .pele-cluster'));
  assert.equal(page.get('.pele-flowchart .pele-node[data-id="A"] rect').style.fill, '#123456');
  assert.equal(page.document.querySelectorAll('.pele-sequence .pele-message').length, 2);
  assert.match(page.get('.pele-sequence').textContent, /AOR 체크 편집 후 기존 설정 저장/);
  assert.match(page.get('.pele-sequence').textContent, /CurrentConfigInfo.DefectTypes에 보관/);
  assert.equal(page.get('pre > code.language-mermaid').textContent.trim(), invalid);
  assert.match(page.get('#status-stack').textContent, /일부 다이어그램을 코드로 표시합니다/);
});
