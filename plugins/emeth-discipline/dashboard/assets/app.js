'use strict';

(function startDashboard() {
  const core = globalThis.EmethDashboardCore;
  const motion = globalThis.EmethMotion;
  if (!core) return;

  const STORAGE = Object.freeze({
    accent: 'emeth.dashboard.accent',
    background: 'emeth.dashboard.background',
    project: 'emeth.dashboard.project',
    theme: 'emeth.dashboard.theme',
  });
  const initialLocation = new URLSearchParams(globalThis.location.search);
  const state = {
    projects: [],
    selectedProjectId: null,
    index: null,
    view: globalThis.location.pathname === '/architecture' ? 'architecture'
      : initialLocation.has('design') ? 'documents' : 'work',
    searches: {work: '', documents: '', flow: ''},
    get globalSearch() { return this.searches[this.view] || ''; },
    set globalSearch(value) { this.searches[this.view] = value; },
    workPosition: null,
    returnTo: null,
    flowFilter: 'all',
    projectSearch: '',
    issueQuick: 'all',
    issueType: 'all',
    issueStatus: 'all',
    issueRisk: 'all',
    issueSort: 'date-desc',
    documentKind: 'all',
    documentStatus: 'all',
    documentSort: 'date-desc',
    workListCollapsed: false,
    filtersOpen: false,
    documentListCollapsed: false,
    selectedIssue: null,
    issueProgress: new Map(),
    selectedDocument: null,
    documents: new Map(),
    documentErrors: new Map(),
    loading: false,
    notice: null,
    error: null,
    health: null,
    expectedVersion: initialLocation.get('expected_version'),
    requestedProjectId: initialLocation.get('project'),
    projectPanelCollapsed: document.documentElement.dataset.sidebar === 'collapsed',
    projectTransition: null,
    drawerOpen: false,
    backgroundUrl: null,
  };
  const indexRequestGate = core.createLatestRequestGate();
  const documentRequestGate = core.createDocumentRequestGate();

  const byId = (id) => document.getElementById(id);
  const elements = {
    shell: byId('app-shell'),
    workspace: document.querySelector('.workspace'),
    skipLink: document.querySelector('.skip-link'),
    panel: byId('project-panel'),
    projectList: byId('project-list'),
    projectSearch: byId('project-search'),
    currentProject: byId('current-project'),
    currentProjectPath: byId('current-project-path'),
    projectCount: byId('project-count'),
    viewTitle: byId('view-title'),
    globalSearch: byId('global-search'),
    refresh: byId('refresh-button'),
    tabs: byId('view-tabs'),
    viewPanel: byId('view-panel'),
    status: byId('status-stack'),
    menu: byId('menu-button'),
    panelToggle: byId('panel-toggle'),
    close: byId('drawer-close'),
    scrim: byId('drawer-scrim'),
    theme: byId('theme-button'),
    backgroundMode: byId('background-mode'),
    background: byId('background-button'),
    backgroundFile: byId('background-file'),
    accent: byId('accent-color'),
  };

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(text, className) {
    const node = make('button', className, text);
    node.type = 'button';
    return node;
  }

  function selectedProject() {
    return state.projects.find((project) => project.id === state.selectedProjectId) || null;
  }

  function dashboardLocation(projectId, designId, file) {
    const params = new URLSearchParams();
    if (state.expectedVersion) params.set('expected_version', state.expectedVersion);
    if (projectId) params.set('project', projectId);
    if (designId) params.set('design', designId);
    if (file) params.set('file', file);
    return '/dashboard' + (params.size ? `?${params}` : '');
  }

  function updateProjectLocation(projectId) {
    if (state.view === 'architecture') return;
    const documentKey = state.view === 'documents' ? state.selectedDocument : null;
    const [record, query] = (documentKey || '').split('?');
    const [kind, id] = record.split(':');
    const file = new URLSearchParams(query).get('file');
    globalThis.history.replaceState(null, '', dashboardLocation(projectId, kind === 'design' ? id : undefined, file));
  }

  function readableError(error, fallback) {
    const messages = {
      'registry-invalid': '프로젝트 레지스트리를 읽을 수 없습니다. 설정 파일을 확인하세요.',
      'project-unavailable': '프로젝트를 읽을 수 없습니다. 등록된 경로를 확인하세요.',
      'record-not-found': '요청한 문서를 더 이상 찾을 수 없습니다. 다시 읽어 주세요.',
      'project-available': '사용 가능한 프로젝트는 목록에서 지울 수 없습니다.',
    };
    return messages[error?.code] || error?.message || fallback;
  }

  function errorTitle(error) {
    if (error?.code === 'server-unreachable') return '서버 연결 끊김';
    if (error?.code?.startsWith('registry-')) return '프로젝트 레지스트리 오류';
    if (error?.code?.startsWith('project-')) return '프로젝트 오류';
    if (error?.code?.startsWith('record-')) return '문서 오류';
    return '오류';
  }

  async function api(path, options = {}) {
    let response;
    try {
      response = await fetch(path, {
        ...options,
        headers: { Accept: 'application/json', ...(options.headers || {}) },
      });
    } catch (cause) {
      const error = new Error('서버 연결이 끊겼습니다. Emeth Discipline 서버 상태를 확인하세요.', { cause });
      error.code = 'server-unreachable';
      throw error;
    }
    if (!response.ok) {
      let detail;
      try {
        detail = await response.json();
      } catch {
        detail = null;
      }
      const error = new Error(detail?.error?.message || '요청을 처리하지 못했습니다.');
      error.code = detail?.error?.code || `http-${response.status}`;
      error.status = response.status;
      throw error;
    }
    if (response.status === 204) return null;
    return response.json();
  }

  function setLoading(loading, notice) {
    state.loading = loading;
    state.notice = notice || null;
    updateContext();
    renderStatus();
  }

  function setError(error, fallback) {
    state.error = error ? { code: error.code, message: readableError(error, fallback) } : null;
    renderStatus();
  }

  function renderStatus() {
    elements.status.replaceChildren();
    if (state.expectedVersion && state.health && state.expectedVersion !== state.health.version) {
      const version = make('section', 'status-message status-warning');
      version.setAttribute('role', 'alert');
      version.append(
        make('strong', '', '서버 재시작 필요'),
        make('span', '', `요청 버전 ${state.expectedVersion}, 실행 버전 ${state.health.version}`),
      );
      elements.status.append(version);
    }
    if (state.error) {
      const error = make('section', 'status-message status-error');
      error.setAttribute('role', 'alert');
      error.append(make('strong', '', errorTitle(state.error)), make('span', '', state.error.message));
      elements.status.append(error);
    } else if (!state.projectTransition && (state.loading || state.notice)) {
      const info = make('section', 'status-message');
      info.setAttribute('role', 'status');
      info.append(make('strong', '', state.loading ? '읽는 중' : '상태'), make('span', '', state.notice || '최신 상태입니다.'));
      elements.status.append(info);
    }
  }

  async function loadProjects(options = {}) {
    setLoading(true, options.notice || '등록 프로젝트를 읽습니다.');
    setError(null);
    try {
      state.projects = (await api('/api/v1/projects')).projects || [];
      let requestedProjectId = options.keepSelection ? state.selectedProjectId : state.requestedProjectId;
      if (!options.keepSelection && !requestedProjectId) {
        try { requestedProjectId = localStorage.getItem(STORAGE.project); } catch { /* Optional preference. */ }
      }
      state.selectedProjectId = core.initialProjectId(state.projects, requestedProjectId);
      renderProjects();
      const project = selectedProject();
      if (!project) {
        state.index = null;
        state.loading = false;
        state.notice = null;
        updateContext();
        renderStatus();
        renderView();
        return;
      }
      await selectProject(project.id, { focusReturn: false, save: false });
    } catch (error) {
      state.projects = [];
      state.index = null;
      state.loading = false;
      setError(error, '등록 프로젝트를 읽지 못했습니다.');
      renderProjects();
      updateContext();
      renderView();
    }
  }

  async function loadIndex(refresh = false, updateProjects = false) {
    if (updateProjects && state.projectTransition) return;
    const project = selectedProject();
    if (!project || project.availability !== 'available') {
      state.index = null;
      state.loading = false;
      state.notice = null;
      renderStatus();
      renderView();
      return;
    }
    const requestProjectId = project.id;
    const request = indexRequestGate.begin(requestProjectId);
    const previousReadAt = state.index?.read_at || null;
    let documentsInvalidated = false;
    if (!updateProjects || refresh) {
      setLoading(true, refresh ? '프로젝트 원본을 다시 읽습니다.' : '프로젝트 작업을 읽습니다.');
      setError(null);
    }
    try {
      const includeProjects = refresh || updateProjects;
      const route = includeProjects ? 'dashboard' : 'index';
      const data = await api(`/api/v1/projects/${requestProjectId}/${route}${refresh ? '?refresh=1' : ''}`);
      if (!indexRequestGate.isCurrent(request, state.selectedProjectId)) return;
      const index = includeProjects ? data.index : data;
      if (includeProjects) state.projects = data.projects || [];
      const projectPosition = state.projects.findIndex((item) => item.id === requestProjectId);
      if (projectPosition >= 0) {
        state.projects[projectPosition] = { ...state.projects[projectPosition], ...index.project };
      }
      if (refresh || previousReadAt !== index.read_at) {
        documentRequestGate.invalidate();
        state.issueProgress.clear();
        state.documents.clear();
        state.documentErrors.clear();
        documentsInvalidated = true;
      }
      state.index = index;
      state.error = null;
      state.loading = false;
      state.notice = refresh ? '프로젝트를 다시 읽었습니다.' : null;
    } catch (error) {
      if (!indexRequestGate.isCurrent(request, state.selectedProjectId)) return;
      state.index = null;
      state.loading = false;
      setError(error, '프로젝트 작업을 읽지 못했습니다.');
    }
    renderStatus();
    updateContext();
    renderProjects();
    if (updateProjects && previousReadAt && !documentsInvalidated && state.index) return;
    renderView();
    if (documentsInvalidated && state.view === 'documents' && state.selectedDocument) {
      await loadDocument(state.selectedDocument);
    }
  }

  async function selectProject(projectId, options = {}) {
    const project = state.projects.find((item) => item.id === projectId);
    if (!project) return;
    if (state.selectedProjectId === projectId && state.index && !state.loading) {
      if (state.drawerOpen) closeDrawer(options.focusReturn !== false);
      return;
    }
    if (options.save !== false && state.view !== 'work') {
      if (state.view === 'architecture') globalThis.EmethArchitecture.leave();
      state.view = 'work';
      updateTabs();
      updateProjectLocation(project.id);
      renderProjects();
      renderView();
    }
    const transition = motion.begin(elements.viewPanel);
    state.projectTransition = transition;
    indexRequestGate.invalidate();
    state.selectedProjectId = project.id;
    state.workPosition = state.returnTo = null;
    state.searches = {work: '', documents: '', flow: ''};
    state.flowFilter = state.issueQuick = state.issueType = state.issueStatus = state.issueRisk = 'all';
    state.documentKind = state.documentStatus = 'all';
    state.workListCollapsed = state.documentListCollapsed = false;
    state.index = null;
    state.selectedIssue = null;
    state.issueProgress.clear();
    state.selectedDocument = null;
    documentRequestGate.invalidate();
    state.documents.clear();
    state.documentErrors.clear();
    if (options.save !== false) {
      try { localStorage.setItem(STORAGE.project, project.id); } catch { /* The URL retains the selection. */ }
    }
    state.requestedProjectId = project.id;
    updateProjectLocation(project.id);
    if (state.drawerOpen) closeDrawer(options.focusReturn !== false);
    renderProjects();
    updateContext();
    try {
      if (state.view === 'architecture' && project.availability === 'available') {
        state.loading = false;
        state.notice = null;
        renderStatus();
        renderView();
        await globalThis.EmethArchitecture.load(project.id, new URLSearchParams(globalThis.location.search).get('document'));
      } else if (project.availability === 'available') {
        await loadIndex(false);
      } else {
        state.loading = false;
        state.notice = null;
        setError(null);
        renderStatus();
        renderView();
      }
    } finally {
      if (state.projectTransition === transition) state.projectTransition = null;
      motion.finish(transition);
    }
  }

  async function forgetUnavailable() {
    const project = selectedProject();
    if (!project || project.availability !== 'unavailable') return;
    const confirmed = globalThis.confirm(`“${project.name}”을 등록 목록에서 지울까요?\n프로젝트 파일은 삭제하지 않습니다.`);
    if (!confirmed) return;
    setLoading(true, '사용할 수 없는 프로젝트를 목록에서 지웁니다.');
    try {
      await api(`/api/v1/projects/${project.id}`, { method: 'DELETE' });
      state.selectedProjectId = null;
      try { localStorage.removeItem(STORAGE.project); } catch { /* Optional preference. */ }
      await loadProjects({ notice: '프로젝트를 목록에서 지웠습니다.' });
    } catch (error) {
      state.loading = false;
      setError(error, '프로젝트를 목록에서 지우지 못했습니다.');
    }
  }

  function updateContext() {
    const project = selectedProject();
    document.body.dataset.workspaceView = state.view;
    elements.currentProject.textContent = project?.name || '선택 안 됨';
    elements.menu.title = project?.root || '프로젝트 선택';
    elements.currentProjectPath.textContent = project?.root || '';
    elements.currentProjectPath.title = project?.root || '';
    elements.projectCount.textContent = String(state.projects.length);
    elements.viewTitle.textContent = { architecture: '프로젝트 문서', work: '작업 현황', documents: '프로젝트 문서', flow: '흐름 점검' }[state.view];
    const collections = byId('document-collections');
    collections.hidden = !['documents', 'architecture'].includes(state.view) || project?.availability !== 'available';
    for (const choice of collections.children) choice.setAttribute('aria-pressed', String(choice.dataset.collection === state.view));
    document.title = `${elements.viewTitle.textContent} · Emeth Discipline`;
    const available = project?.availability === 'available';
    elements.globalSearch.disabled = !available;
    if (elements.globalSearch.value !== state.globalSearch) elements.globalSearch.value = state.globalSearch;
    const context = byId('return-context');
    context.hidden = !state.returnTo || state.returnTo.view === state.view;
    if (!context.hidden) {
      const back = button('← ' + state.returnTo.label, 'context-back');
      back.addEventListener('click', returnToSource);
      context.replaceChildren(back);
    }
    elements.globalSearch.placeholder = state.view === 'work' ? '이슈 검색' : '검색';
    elements.refresh.disabled = !available || state.loading;
  }

  function renderProjects(focusKey = document.activeElement?.dataset?.focusKey || null) {
    const projects = core.projectOptions(state.projects, state.projectSearch);
    elements.projectList.replaceChildren();
    if (projects.length === 0) {
      elements.projectList.append(make('p', 'project-list-empty', state.projects.length ? '검색 결과 없음' : '등록 프로젝트 없음'));
      updateContext();
      return;
    }
    for (const project of projects) {
      const option = button('', 'project-option');
      option.dataset.activity = project.availability !== 'available' ? 'unavailable'
        : project.counts?.active > 0 ? 'active' : project.counts?.blocked > 0 ? 'blocked' : 'idle';
      option.dataset.projectId = project.id;
      option.dataset.focusKey = `project:${project.id}`;
      option.setAttribute('role', 'option');
      const selected = project.id === state.selectedProjectId;
      option.setAttribute('aria-selected', String(selected));
      if (selected) option.setAttribute('aria-current', 'true');
      const name = make('span', 'project-name', project.name);
      const availability = project.availability === 'available' ? '사용 가능' : '사용 불가';
      const counts = project.availability === 'available'
        ? `활성 ${project.counts?.active ?? 0} · 보류 ${project.counts?.blocked ?? 0}`
        : '경로 확인 필요';
      const cue = make('span', 'project-rail-cue');
      cue.setAttribute('aria-hidden', 'true');
      cue.append(make('span', 'rail-cue-primary', core.projectRailCue(project, state.projects)));
      const indicator = make('span', 'project-indicator');
      indicator.setAttribute('aria-hidden', 'true');
      if (project.availability !== 'available') indicator.textContent = '!';
      cue.append(indicator);
      option.setAttribute('aria-label', `${project.name}, ${availability}, ${counts}${project.latest_issue ? `, 최근 작업 ${project.latest_issue.title}` : ''}, 경로 ${project.root}`);
      const copy = make('span', 'project-copy');
      const heading = make('span', 'project-option-heading');
      heading.append(name);
      if (project.counts?.active) {
        const activeCount = make('span', 'project-active-count', String(project.counts.active));
        activeCount.title = `활성 작업 ${project.counts.active}개`;
        heading.append(activeCount);
      }
      copy.append(heading);
      if (project.availability !== 'available') {
        copy.append(make('span', 'project-latest availability-unavailable', '경로 확인 필요'));
      } else {
        const latest = make('span', 'project-latest', project.latest_issue?.title || '등록된 작업 없음');
        latest.title = project.latest_issue ? `${project.latest_issue.id} · ${formatDate(project.latest_issue.created_at)} 등록` : '';
        copy.append(latest);
      }
      if (project.counts?.blocked) copy.append(make('span', 'project-blocked', `보류 ${project.counts.blocked}`));
      if (state.projects.some((peer) => peer.id !== project.id && peer.name === project.name)) {
        copy.append(make('span', 'project-root', project.root));
      }
      option.append(cue, copy);
      option.title = `${project.name}\n${project.root}\n${availability}, ${counts}`;
      option.addEventListener('click', () => selectProject(project.id));
      elements.projectList.append(option);
    }
    updateContext();
    core.restoreFocusByKey(elements.projectList, focusKey);
  }

  function controlGroup(title, className) {
    const fieldset = make('fieldset', `filter-group ${className || ''}`.trim());
    fieldset.append(make('legend', '', title));
    return fieldset;
  }

  function selectControl(label, value, options, onChange, focusKey) {
    const wrapper = make('label', 'select-control');
    wrapper.append(make('span', '', label));
    const select = document.createElement('select');
    select.dataset.focusKey = focusKey;
    for (const [optionValue, optionLabel] of options) {
      const option = make('option', '', optionLabel);
      option.value = optionValue;
      option.selected = optionValue === value;
      select.append(option);
    }
    select.addEventListener('change', () => onChange(select.value));
    wrapper.append(select);
    return wrapper;
  }

  function renderWork() {
    const fragment = document.createDocumentFragment();
    const controls = make('section', 'filters');
    controls.setAttribute('aria-label', '작업 필터');
    const quick = controlGroup('프로젝트 전체 작업 · 상태별 보기', 'quick-filter');
    const counts = { active: 0, blocked: 0, 'completed-group': 0, all: state.index.issues.length };
    for (const issue of state.index.issues) {
      if (core.ACTIVE_STATUSES.has(issue.status)) counts.active += 1;
      else if (issue.status === 'blocked') counts.blocked += 1;
      else if (core.COMPLETE_STATUSES.has(issue.status)) counts['completed-group'] += 1;
    }
    for (const [value, label] of [['all', '전체'], ['active', '활성'], ['blocked', '보류'], ['completed-group', '완료']]) {
      const count = counts[value];
      const item = button('', 'segmented-button');
      item.dataset.quick = value;
      item.dataset.empty = String(count === 0);
      item.append(make('span', 'metric-label', label), make('strong', 'metric-value', String(count)));
      item.setAttribute('aria-label', `${label} ${count}개 · 프로젝트 전체`);
      item.dataset.focusKey = `work:quick:${value}`;
      item.setAttribute('aria-pressed', String(state.issueQuick === value));
      item.addEventListener('click', () => { state.issueQuick = value; state.issueStatus = 'all'; renderView(); });
      quick.append(item);
    }
    const category = controlGroup('유형', 'axis-filter');
    category.append(selectControl('유형', state.issueType, [
      ['all', '전체 유형'],
      ...Object.entries(core.ISSUE_TYPES),
    ], (value) => { state.issueType = value; renderView(); }, 'work:type'));
    const status = controlGroup('상태', 'axis-filter');
    status.append(selectControl('상태', state.issueStatus, [
      ['all', '전체 상태'],
      ...['open', 'doing', 'blocked', 'resolved', 'cancelled', 'superseded'].map((value) => [value, core.STATUSES[value]]),
    ], (value) => { state.issueStatus = value; state.issueQuick = 'all'; renderView(); }, 'work:status'));
    const risk = controlGroup('위험도', 'axis-filter');
    risk.append(selectControl('위험도', state.issueRisk, [
      ['all', '전체 위험도'],
      ...Object.entries(core.RISKS),
    ], (value) => { state.issueRisk = value; renderView(); }, 'work:risk'));
    controls.append(category, status, risk);
    const toolbar = make('aside', 'work-toolbar');
    const filterCount = [state.issueType, state.issueRisk, state.issueStatus].filter(value => value !== 'all').length;
    const filters = button('', 'issue-filter-toggle');
    const icon = make('span', 'nav-symbol icon-settings');
    icon.setAttribute('aria-hidden', 'true');
    filters.append(icon, make('span', 'filter-name', '필터'));
    if (filterCount) filters.append(make('span', '', String(filterCount)));
    filters.setAttribute('aria-label', filterCount ? `필터 ${filterCount}개 적용 중` : '필터');
    filters.dataset.focusKey = 'work:filters';
    filters.setAttribute('aria-controls', 'issue-filters');
    filters.setAttribute('aria-expanded', String(state.filtersOpen));
    controls.id = 'issue-filters';
    controls.hidden = !state.filtersOpen;
    filters.addEventListener('click', () => {
      state.filtersOpen = !state.filtersOpen;
      controls.hidden = !state.filtersOpen;
      filters.setAttribute('aria-expanded', String(state.filtersOpen));
    });
    if (filterCount) {
      const reset = button('초기화', 'clear-issue-filters');
      reset.addEventListener('click', () => {
        state.issueType = state.issueStatus = state.issueRisk = 'all';
        renderView('work:filters');
      });
      controls.append(reset);
    }

    const issues = core.selectIssues(state.index, {
      search: state.globalSearch,
      quick: state.issueQuick,
      type: state.issueType,
      status: state.issueStatus,
      risk: state.issueRisk,
      sort: state.issueSort,
    });
    const listToggle = button('', 'icon-button list-toggle');
    listToggle.append(make('span', 'issue-fold'));
    const toggleLabel = state.workListCollapsed ? '작업 목록 펼치기' : '작업 목록 접기';
    listToggle.dataset.focusKey = 'work:list-toggle';
    listToggle.dataset.tooltip = toggleLabel;
    listToggle.setAttribute('aria-label', toggleLabel);
    listToggle.setAttribute('aria-controls', 'work-list');
    listToggle.setAttribute('aria-expanded', String(!state.workListCollapsed));
    listToggle.addEventListener('click', () => {
      state.workListCollapsed = !state.workListCollapsed;
      renderView('work:list-toggle');
    });
    toolbar.append(make('h2', '', '이슈'), quick);
    toolbar.append(filters, controls);
    fragment.append(toolbar);
    const listContent = make('div', 'collapsible-list-content');
    const position = issues.findIndex(issue => issue.id === state.selectedIssue);
    if (position < 0) state.selectedIssue = null;
    const feed = make('div', 'issue-feed');
    feed.id = 'work-list';
    feed.hidden = state.workListCollapsed;
    if (issues.length === 0) {
      const empty = emptyState(state.index.issues.length ? '조건에 맞는 이슈가 없습니다' : '등록된 작업 없음');
      if (state.index.issues.length) {
        const reset = button('검색과 필터 초기화', 'reset-filters');
        reset.addEventListener('click', () => {
          state.issueQuick = state.issueType = state.issueStatus = state.issueRisk = 'all';
          state.globalSearch = elements.globalSearch.value = '';
          renderView('work:quick:all');
        });
        empty.append(reset);
      }
      feed.append(empty);
      listContent.append(listToggle, feed);
    } else {
      const wrap = make('div', 'issue-table-wrap');
      wrap.dataset.project = state.selectedProjectId;
      wrap.dataset.query = JSON.stringify([state.issueQuick, state.issueType, state.issueStatus, state.issueRisk, state.globalSearch, state.issueSort]);
      wrap.setAttribute('role', 'region');
      wrap.setAttribute('aria-label', '이슈 목록');
      const rows = make('ul', 'issue-table');
      const fields = [['id', 'ID'], ['title', '이슈'], ['type', '유형'], ['status', '상태'], ['risk', '위험도'], ['date', '변경일']];
      const ordering = make('div', 'issue-ordering');
      const options = fields.flatMap(([field, label]) => [
        [field + '-asc', label + ' 오름차순'], [field + '-desc', label + ' 내림차순'],
      ]);
      const labels = { 'date-desc': '최근 변경순', 'date-asc': '오래된 변경순', 'risk-asc': '위험도 높은순', 'risk-desc': '위험도 낮은순' };
      const group = {all:'전체 이슈', active:'활성 이슈', blocked:'보류 이슈', 'completed-group':'완료 이슈'}[state.issueQuick];
      const heading = make('h2', '', state.globalSearch ? '검색 결과' : group);
      heading.append(make('span', '', String(issues.length)));
      ordering.append(heading, selectControl('정렬 기준', state.issueSort,
        options.map(([value, label]) => [value, labels[value] || label]),
        value => { state.issueSort = value; renderView(); }, 'work:order'));
      ordering.append(listToggle);
      for (const issue of issues) rows.append(renderIssue(issue));
      wrap.append(rows);
      const layout = make('div', position >= 0 ? 'issue-layout is-reading' : 'issue-layout');
      feed.append(wrap);
      const inbox = make('div', 'issue-inbox');
      inbox.append(ordering, feed);
      layout.append(inbox);
      if (position >= 0) layout.append(renderIssueDetail(issues, position));
      listContent.append(layout);
    }
    fragment.append(listContent);
    fragment.append(renderDiagnostics());
    return fragment;
  }

  function selectIssue(id, returnId) {
    state.selectedIssue = id;
    state.workListCollapsed = false;
    renderView(id ? 'work:back' : `work:issue:${returnId}`);
    if (id) {
      const target = byId('issue-reader');
      animateEntrance(target);
    } else byId(`issue-${returnId}`)?.scrollIntoView?.({ block: 'nearest' });
  }

  function renderIssue(issue) {
    const selected = state.selectedIssue === issue.id;
    const row = make('li', selected ? 'issue-row is-selected' : 'issue-row');
    row.dataset.issueId = issue.id;
    row.id = `issue-${issue.id}`;
    const toggle = button('', 'issue-toggle');
    toggle.dataset.focusKey = `work:issue:${issue.id}`;
    toggle.setAttribute('aria-pressed', String(selected));
    toggle.append(make('span', 'issue-title', issue.title));
    const preview = issue.blocker || issue.current_summary;
    if (preview && preview !== issue.title) {
      const line = make('span', issue.blocker ? 'issue-preview status-blocked' : 'issue-preview');
      const firstLine = String(preview).trim().split(/\r?\n/, 1)[0];
      line.textContent = /[*_`[\]]|^#|^[-+] /.test(firstLine) ? issueText(firstLine).textContent : firstLine;
      toggle.append(line);
    }
    toggle.addEventListener('click', () => selectIssue(issue.id));
    const metadata = make('span', 'row-meta');
    const date = make('time', 'issue-date', formatDate(issue.updated_at));
    if (issue.updated_at) date.dateTime = issue.updated_at;
    metadata.append(make('span', 'issue-id', issue.id), make('span', 'issue-cell-type', core.ISSUE_TYPES[issue.type] || issue.type),
      make('span', 'issue-cell-risk risk-' + issue.risk, '위험도 ' + (core.RISKS[issue.risk] || issue.risk)), date);
    toggle.prepend(issueStatus(issue));
    toggle.append(metadata);
    row.append(toggle);
    return row;
  }

  function issueStatus(issue) {
    return make('span', `issue-status status-${issue.status}`, core.STATUSES[issue.status] || issue.status);
  }

  function renderIssueDetail(issues, position) {
    const issue = issues[position];
    const detail = make('article', 'issue-detail');
    detail.id = 'issue-reader';
    detail.dataset.issueId = issue.id;
    detail.setAttribute('aria-labelledby', 'issue-reader-title');
    const nav = make('nav', 'issue-navigation');
    nav.setAttribute('aria-label', '이슈 탐색');
    const back = button('', 'issue-back');
    back.append(make('span', 'issue-arrow arrow-back'), '목록');
    back.dataset.focusKey = 'work:back';
    back.addEventListener('click', () => selectIssue(null, issue.id));
    nav.append(back, make('span', 'issue-id', issue.id), make('span', '', `${position + 1} / ${issues.length}`));
    for (const [offset, label, arrow] of [[-1, '이전 이슈', 'up'], [1, '다음 이슈', 'down']]) {
      const next = button('', 'icon-button');
      next.append(make('span', 'issue-arrow arrow-' + arrow));
      next.setAttribute('aria-label', label);
      next.title = label;
      next.disabled = !issues[position + offset];
      next.addEventListener('click', () => selectIssue(issues[position + offset].id));
      nav.append(next);
    }
    nav.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      const target = issues[position + (event.key === 'ArrowUp' ? -1 : 1)];
      if (target) selectIssue(target.id);
    });
    const header = make('header', 'issue-header');
    const title = make('h2', '', issue.title);
    title.id = 'issue-reader-title';
    const meta = make('div', 'issue-meta');
    meta.append(issueStatus(issue),
      make('span', '', core.ISSUE_TYPES[issue.type] || issue.type),
      make('span', `risk-${issue.risk}`, '위험도 ' + (core.RISKS[issue.risk] || issue.risk)));
    if (issue.updated_at) meta.append(make('span', '', formatDate(issue.updated_at, true) + ' 변경'));
    header.append(title, meta);
    detail.append(nav, header);
    if (issue.current_summary) detail.append(issueText(issue.current_summary));
    if (issue.blocker) detail.append(issueNote('막힌 이유', issue.blocker, 'status-blocked'));
    if (issue.unblock_condition) detail.append(issueNote('재개 조건', issue.unblock_condition));
    if (issue.next_action && !core.COMPLETE_STATUSES.has(issue.status)) {
      detail.append(issueNote('다음 행동', issue.next_action, 'status-doing'));
    }
    const flow = renderIssueFlow(issue);
    if (flow) detail.append(flow);
    detail.append(renderIssueProgress(issue.id));
    return detail;
  }

  function detailField(label, value) {
    const item = make('section', 'detail-field');
    item.append(make('h3', '', label), make('p', '', value));
    return item;
  }

  function issueText(value) {
    const body = make('div', 'markdown-body issue-text');
    body.innerHTML = core.renderMarkdown(value, { preserveBreaks: true });
    return body;
  }

  function issueNote(label, value, tone = '') {
    const note = make('section', 'issue-note');
    note.append(make('h3', tone, label), issueText(value));
    return note;
  }

  function progressEntries(body) {
    const events = body.events.map(event => {
      let label = '기록';
      if (event.kind === 'transition') label = `${core.STATUSES[event.from]} → ${core.STATUSES[event.to]}`;
      if (event.kind === 'decision') label = event.effective === false ? '이전 결정' : '결정';
      return { id: event.id, label, at: event.at, text: event.summary };
    });
    const evidence = body.evidence.map(item => ({
      label: item.active === false ? '효력 없는 근거' : '근거',
      id: item.id, at: item.observedAt, text: item.observation, location: item.location,
    }));
    const timestamp = entry => {
      const date = Date.parse(entry.at);
      return Number.isNaN(date) ? -Infinity : date;
    };
    return [...events, ...evidence].sort((a, b) => timestamp(b) - timestamp(a));
  }

  function renderIssueProgress(id) {
    // Preserve open disclosures on unchanged polls; refresh and project switch clear the cache.
    if (state.issueProgress.has(id)) return state.issueProgress.get(id);
    const section = make('section', 'issue-progress');
    state.issueProgress.set(id, section);
    section.textContent = '진행 기록을 불러오는 중…';
    api(`/api/v1/projects/${state.selectedProjectId}/documents/issue/${id}`).then(({ body }) => {
      if (state.issueProgress.get(id) !== section) return;
      section.replaceChildren();
      appendIssueContext(section, body);
      appendHistory(section, progressEntries(body), id);
    }).catch(() => {
      if (state.issueProgress.get(id) !== section) return;
      state.issueProgress.delete(id);
      const retry = button('다시 시도', 'text-link');
      retry.addEventListener('click', () => section.replaceWith(renderIssueProgress(id)));
      section.replaceChildren('진행 기록을 읽지 못했습니다. ', retry);
    });
    return section;
  }

  function appendIssueContext(section, body) {
    const { milestones, criteria } = body;
    const goal = body.objective?.summary || body.impact;
    if (milestones.length) {
      const labels = { pending: '예정', doing: '진행 중', blocked: '보류', done: '완료' };
      const done = milestones.filter(item => item.status === 'done').length;
      const list = make('ul', 'issue-milestones');
      for (const item of milestones) {
        const row = make('li');
        row.append(make('span', `milestone-${item.status}`, labels[item.status]),
          make('span', '', item.summary + (item.required === false ? ' (선택)' : '')));
        list.append(row);
      }
      section.append(make('h3', '', `마일스톤 · ${done}/${milestones.length} 완료`), list);
    }
    if (goal || criteria.length) {
      const context = make('details', 'issue-criteria');
      const summary = make('summary', '', '배경과 완료 조건');
      summary.append(make('span', '', String(criteria.length)));
      context.append(summary);
      context.firstChild.dataset.focusKey = 'work:criteria';
      if (goal) context.append(issueText(goal));
      const conditions = make('ul');
      for (const item of criteria) conditions.append(make('li', '', item.text));
      if (criteria.length) context.append(conditions);
      section.append(context);
    }
  }

  function appendHistory(section, entries, id) {
    if (!entries.length) return;
    const list = make('ol', 'issue-history');
    section.append(make('h3', '', `진행 기록 · ${entries.length}`), list);
    const toggle = button('', 'text-link history-toggle');
    toggle.dataset.focusKey = `work:history:${id}`;
    function showHistory(full) {
      if (!full) while (list.childElementCount > 3) list.lastChild.remove();
      for (const entry of entries.slice(list.childElementCount, full ? entries.length : 3)) {
        const row = make('li');
        const header = make('div', 'history-heading');
        header.append(make('strong', '', entry.label));
        if (entry.at) {
          const time = make('time', '', formatDate(entry.at, true));
          time.dateTime = entry.at;
          header.append(time);
        }
        row.append(header);
        if (entry.text.length > 200) {
          const disclosure = make('details', 'history-entry');
          const summary = make('summary');
          summary.append(make('span', 'entry-excerpt', String(entry.text).slice(0, 120) + '…'),
            make('span', 'entry-expand', ' 펼치기'), make('span', 'entry-collapse', '접기'));
          summary.dataset.focusKey = `work:entry:${id}:${entry.id}`;
          disclosure.append(summary, issueText(entry.text));
          row.append(disclosure);
        } else {
          row.append(issueText(entry.text));
        }
        if (entry.location) row.append(make('div', 'history-source', entry.location));
        list.append(row);
      }
      toggle.textContent = full ? '최근 기록만 보기' : `이전 기록 ${entries.length - 3}건 더 보기`;
      toggle.setAttribute('aria-expanded', String(full));
    }
    showHistory(false);
    if (entries.length > 3) {
      toggle.addEventListener('click', () => {
        showHistory(toggle.getAttribute('aria-expanded') !== 'true');
      });
      section.append(toggle);
    }
  }

  function renderIssueFlow(issue) {
    const section = make('section', 'issue-flow');
    const chain = make('dl', 'linked-documents');
    for (const [kind, ids] of [['design', issue.design_ids || []], ['plan', issue.plan_ids || []], ['spec', issue.spec_ids || []]]) {
      if (!ids.length) continue;
      chain.append(make('dt', '', ({ design: '설계', plan: '기존 플랜', spec: '기존 스펙' })[kind]));
      const group = make('dd');
      for (const id of ids) {
        const record = state.index[({ design: 'designs', plan: 'plans', spec: 'specs' })[kind]]?.find((item) => item.id === id);
        const link = button('', 'text-link linked-document');
        link.append(make('span', 'linked-document-id', id), make('span', '', record?.title || '문서를 찾을 수 없음'));
        link.dataset.focusKey = 'work:link:' + id;
        link.addEventListener('click', () => {
          state.returnTo = { view: 'work', label: issue.id + ' 이슈로 돌아가기', focusKey: link.dataset.focusKey, parent: state.returnTo };
          openDocument(kind, id);
        });
        group.append(link);
      }
      chain.append(group);
    }
    if (chain.childElementCount) {
      const links = make('details', 'issue-links');
      const summary = make('summary', '', '연결 문서');
      summary.append(make('span', '', String(chain.querySelectorAll('button').length)));
      links.append(summary, chain);
      section.append(links);
    }
    const signals = core.signalLabels(issue.flow_signal_ids);
    if (signals.length) section.append(make('p', 'flow-state-text', `흐름 상태: ${signals.join(', ')}`));
    return section.childElementCount ? section : null;
  }

  function renderDocuments() {
    const fragment = document.createDocumentFragment();
    const controls = make('section', 'filters document-filters');
    controls.setAttribute('aria-label', '문서 필터와 정렬');
    const kind = controlGroup('종류', 'axis-filter');
    kind.append(selectControl('종류', state.documentKind, [['all', '전체 문서'], ['design', '설계'], ['plan', '기존 플랜'], ['spec', '기존 스펙']], (value) => {
      state.documentKind = value; renderView();
    }, 'documents:kind'));
    const status = controlGroup('상태', 'axis-filter');
    status.append(selectControl('원본 상태', state.documentStatus, [
      ['all', '전체 상태'], ['draft', '초안'], ['ready', '준비됨'], ['blocked', '보류'],
      ['completed', '완료'], ['cancelled', '취소'], ['superseded', '대체됨'],
    ], (value) => { state.documentStatus = value; renderView(); }, 'documents:status'));
    const sorting = controlGroup('정렬', 'sort-filter');
    sorting.append(selectControl('정렬 기준', state.documentSort, [
      ['date-desc', '최근 변경순'], ['date-asc', '오래된 변경순'], ['id-asc', 'ID 오름차순'], ['id-desc', 'ID 내림차순'],
    ], (value) => { state.documentSort = value; renderView(); }, 'documents:sort'));
    controls.append(kind, status, sorting);
    fragment.append(controls);
    const documents = core.selectDocuments(state.index, {
      search: state.globalSearch,
      kind: state.documentKind,
      status: state.documentStatus,
      sort: state.documentSort,
    });
    const layout = make('div', state.documentListCollapsed ? 'document-layout is-list-collapsed' : 'document-layout');
    layout.classList.toggle('has-document', Boolean(state.selectedDocument));
    const listRegion = make('section', state.documentListCollapsed ? 'document-list-region is-collapsed' : 'document-list-region');
    const heading = make('div', 'section-heading');
    const headingText = make('div', 'section-heading-text');
    headingText.append(make('h2', '', '문서'), make('p', '', `${documents.length}개 표시`));
    const listToggle = button(state.documentListCollapsed ? '›' : '‹', 'icon-button list-toggle');
    const toggleLabel = state.documentListCollapsed ? '문서 목록 펼치기' : '문서 목록 접기';
    listToggle.dataset.focusKey = 'documents:list-toggle';
    listToggle.dataset.tooltip = toggleLabel;
    listToggle.setAttribute('aria-label', toggleLabel);
    listToggle.setAttribute('aria-controls', 'document-list');
    listToggle.setAttribute('aria-expanded', String(!state.documentListCollapsed));
    listToggle.addEventListener('click', () => {
      state.documentListCollapsed = !state.documentListCollapsed;
      renderView('documents:list-toggle');
    });
    heading.append(headingText, listToggle);
    listRegion.append(heading);
    const list = make('div', 'document-list');
    list.id = 'document-list';
    list.hidden = state.documentListCollapsed;
    if (documents.length === 0) {
      list.append(emptyState((state.index.designs?.length || state.index.plans?.length || state.index.specs?.length) ? '검색 결과 없음' : '등록된 문서 없음'));
    } else {
      for (const item of documents) list.append(renderDocumentOption(item));
    }
    listRegion.append(list);
    layout.append(listRegion, renderDocumentDetail());
    fragment.append(layout, renderDiagnostics());
    return fragment;
  }

  function renderDocumentOption(item) {
    const key = `${item.document_kind}:${item.id}`;
    const selected = state.selectedDocument?.split('?', 1)[0] === key;
    const option = button('', 'document-option');
    option.dataset.focusKey = core.documentOptionFocusKey(item.document_kind, item.id);
    option.setAttribute('aria-pressed', String(selected));
    const identity = make('span', 'document-identity');
    option.dataset.kind = item.document_kind;
    const kind = make('span', `document-kind kind-${item.document_kind}`, ({ design: '설계', plan: '기존 플랜', spec: '기존 스펙' })[item.document_kind]);
    const kindIcon = make('span', `nav-symbol ${item.document_kind === 'plan' ? 'icon-plan' : 'icon-document'}`);
    kindIcon.setAttribute('aria-hidden', 'true');
    kind.prepend(kindIcon);
    identity.append(kind, make('strong', '', item.id));
    const related = core.relatedState(item);
    option.append(
      identity,
      make('span', 'document-title', item.title),
      make('span', `document-state status-${item.status}`, core.STATUSES[item.status] || item.status),
    );
    if (item.revision) option.append(make('span', 'document-revision', `v${item.revision}`));
    if (item.superseded_by) option.append(make('span', 'document-related', `승계: ${item.superseded_by}`));
    if ((item.related_issues?.length || item.linked_issue_ids?.length)) {
      option.append(make('span', related.mismatch ? 'document-related mismatch' : 'document-related', related.label));
    }
    option.addEventListener('click', () => openDocument(item.document_kind, item.id));
    return option;
  }

  function renderDocumentDetail() {
    const region = make('article', 'document-detail');
    region.setAttribute('aria-label', '문서 본문');
    if (!state.selectedDocument) {
      region.append(emptyState('문서를 선택하세요'));
      return region;
    }
    const back = button('← 문서 목록', 'document-back');
    back.dataset.focusKey = 'documents:back';
    back.addEventListener('click', () => {
      const [kind, id] = state.selectedDocument.split('?')[0].split(':');
      state.selectedDocument = null;
      state.documentListCollapsed = false;
      updateProjectLocation(state.selectedProjectId);
      renderView(core.documentOptionFocusKey(kind, id), 'documents:kind');
      document.activeElement?.scrollIntoView?.({block: 'nearest'});
    });
    region.append(back);
    const documentError = state.documentErrors.get(state.selectedDocument);
    if (documentError) {
      region.append(emptyState('문서를 읽을 수 없음', documentError.message));
      return region;
    }
    const detail = state.documents.get(state.selectedDocument);
    if (!detail) {
      region.append(emptyState('불러오는 중'));
      return region;
    }
    const header = make('header', 'document-detail-header');
    header.append(
      make('p', `eyebrow kind-${detail.kind}`, ({ design: '설계', plan: '기존 플랜', spec: '기존 스펙' })[detail.kind]),
      make('h2', '', detail.title),
      make('p', 'document-path', detail.relative_path),
    );
    const metadata = make('dl', 'metadata-list');
    const entries = [
      ['ID', detail.id],
      ['상태', core.STATUSES[detail.status] || detail.status],
      ['최근 변경', formatDate(detail.updated_at)],
    ];
    if (detail.metadata?.revision) entries.push(['Revision', String(detail.metadata.revision)]);
    for (const [term, value] of entries) {
      metadata.append(make('dt', '', term), make('dd', '', value || '없음'));
    }
    const body = make('div', 'markdown-body');
    const overviewPath = detail.kind === 'design'
      ? state.index.designs?.find(item => item.id === detail.id)?.relative_path
      : null;
    const overviewDirectory = overviewPath?.slice(0, overviewPath.lastIndexOf('/') + 1);
    body.innerHTML = core.renderMarkdown(typeof detail.body === 'string' ? detail.body : '', {
      resolveLink(href) {
        if (!overviewDirectory) return null;
        const targetPath = core.resolveRelativeDocumentPath(detail.relative_path, href);
        if (targetPath === overviewPath) return dashboardLocation(state.selectedProjectId, detail.id);
        if (!targetPath?.startsWith(overviewDirectory)) return null;
        const name = targetPath.slice(overviewDirectory.length);
        return detail.metadata?.documents?.includes(name) ? dashboardLocation(state.selectedProjectId, detail.id, name) : null;
      },
    });
    const first = body.firstElementChild;
    if (first?.tagName === 'H1' && first.textContent.trim() === detail.title?.trim()) first.remove();
    if (overviewPath && detail.relative_path !== overviewPath) {
      const link = make('a', 'linked-document', '설계 개요');
      link.href = dashboardLocation(state.selectedProjectId, detail.id);
      header.append(link);
    }
    region.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (!link || link.target || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || url.pathname !== '/dashboard' || !url.searchParams.has('design')) return;
      event.preventDefault();
      openDocument('design', url.searchParams.get('design'), {file: url.searchParams.get('file') ?? undefined});
    });
    region.append(header, metadata, body);
    return region;
  }

  async function renderDiagrams(root = elements.viewPanel) {
    const projectId = state.selectedProjectId;
    const view = state.view;
    const documentKey = state.selectedDocument;
    const failed = await globalThis.EmethDashboardDiagrams.render(root);
    if (failed && projectId === state.selectedProjectId && view === state.view && documentKey === state.selectedDocument) {
      state.notice = '일부 다이어그램을 코드로 표시합니다.';
      renderStatus();
    }
  }

  async function openDocument(kind, id, options = {}) {
    const project = selectedProject();
    if (!project) return;
    const query = options.file === undefined ? '' : '?' + new URLSearchParams({ file: options.file });
    const requestKey = `${kind}:${id}${query}`;
    const focusKey = core.documentOptionFocusKey(kind, id);
    if (state.view !== 'documents') {
      state.searches.documents = '';
      state.documentKind = state.documentStatus = 'all';
      state.documentListCollapsed = false;
    }
    state.view = 'documents';
    state.selectedDocument = requestKey;
    updateProjectLocation(project.id);
    state.documentErrors.delete(requestKey);
    updateTabs();
    renderView(globalThis.matchMedia('(max-width: 760px)').matches ? 'documents:back' : focusKey, 'documents:kind');
    await loadDocument(requestKey);
  }

  async function loadDocument(requestKey) {
    const project = selectedProject();
    if (project?.availability !== 'available' || state.documents.has(requestKey)) return;
    const requestProjectId = project.id;
    const documentRequest = documentRequestGate.begin(requestProjectId, requestKey);
    try {
      const detail = await api(`/api/v1/projects/${requestProjectId}/documents/${requestKey.replace(':', '/')}`);
      const disposition = documentRequestGate.disposition(
        documentRequest,
        state.selectedProjectId,
        state.selectedDocument,
      );
      if (!disposition.cache) return;
      state.documents.set(requestKey, detail);
      state.documentErrors.delete(requestKey);
      if (!disposition.render || state.view !== 'documents') return;
      setError(null);
    } catch (error) {
      const disposition = documentRequestGate.disposition(
        documentRequest,
        state.selectedProjectId,
        state.selectedDocument,
      );
      if (!disposition.render || state.view !== 'documents') return;
      state.documentErrors.set(requestKey, {
        code: error.code,
        message: readableError(error, '문서 본문을 읽지 못했습니다.'),
      });
      setError(error, '문서 본문을 읽지 못했습니다.');
    }
    renderView();
  }

  function returnToSource() {
    const source = state.returnTo;
    if (!source) return;
    state.returnTo = source.parent;
    if (source.restore) Object.assign(state, source.restore);
    activateTab(source.view);
    if (source.restore) state.workPosition = source.workPosition;
    core.restoreFocusByKey(elements.viewPanel, source.focusKey);
    if (source.view === 'flow') {
      const list = elements.viewPanel.querySelector('.signal-list');
      if (list) list.scrollTop = source.scroll;
    }
  }

  function renderFlow() {
    const fragment = document.createDocumentFragment();
    const all = core.selectSignals(state.index, state.globalSearch);
    const counts = new Map();
    for (const item of all) counts.set(item.signal, (counts.get(item.signal) || 0) + 1);
    if (!counts.has(state.flowFilter)) state.flowFilter = 'all';
    const nav = make('aside', 'flow-nav');
    nav.append(make('h2', '', '흐름 점검'));
    for (const [key, count] of [['all', all.length], ...counts]) {
      const choice = button(key === 'all' ? '전체' : core.SIGNALS[key] || key, 'flow-filter');
      choice.dataset.focusKey = 'flow:' + key;
      choice.append(make('span', '', count));
      choice.setAttribute('aria-pressed', String(state.flowFilter === key));
      choice.addEventListener('click', () => { state.flowFilter = key; renderView(); });
      nav.append(choice);
    }
    const list = make('section', 'signal-list');
    list.append(make('h2', '', core.SIGNALS[state.flowFilter] || '전체 점검 항목'));
    if (!all.length) list.append(emptyState('확인할 항목 없음'));
    for (const signal of all) {
      if (state.flowFilter !== 'all' && state.flowFilter !== signal.signal) continue;
      const { kind, id } = signal.target;
      const record = state.index[kind + 's']?.find(item => item.id === id);
      const article = make('article', 'signal-card signal-' + signal.signal);
      const target = button('', 'signal-target');
      target.append(make('span', 'issue-id', id), make('span', '', record?.title || '원본 없음'));
      target.disabled = !record;
      target.dataset.focusKey = `flow:target:${kind}:${id}:${signal.signal}`;
      target.addEventListener('click', () => {
        state.returnTo = { view: 'flow', label: '흐름 점검', parent: null, scroll: list.scrollTop, focusKey: target.dataset.focusKey };
        if (kind !== 'issue') {
          openDocument(kind, id);
          return;
        }
        const { issueQuick, issueType, issueRisk, issueStatus, selectedIssue, searches, workListCollapsed } = state;
        state.returnTo.workPosition = state.workPosition;
        state.returnTo.restore = { issueQuick, issueType, issueRisk, issueStatus, selectedIssue, searches, workListCollapsed };
        state.searches = { ...searches, work: '' };
        state.issueQuick = state.issueType = state.issueRisk = state.issueStatus = 'all';
        state.selectedIssue = id;
        state.workListCollapsed = false;
        activateTab('work');
        elements.viewPanel.querySelector('.issue-back')?.focus();
      });
      const header = make('header');
      header.append(make('p', 'signal-name', core.SIGNALS[signal.signal] || signal.signal), target);
      article.append(header, detailField('관찰된 상태', signal.observed), detailField('다음 행동', signal.next_action));
      list.append(article);
    }
    fragment.append(nav, list, renderDiagnostics());
    return fragment;
  }

  function renderDiagnostics() {
    const diagnostics = state.index?.diagnostics || [];
    const section = make('details', 'diagnostics');
    if (diagnostics.length === 0) {
      section.hidden = true;
      return section;
    }
    section.append(make('summary', '', `일부 기록 읽기 실패 · ${diagnostics.length}개`));
    const list = make('ul', '');
    for (const diagnostic of diagnostics) {
      const item = make('li', '');
      item.append(make('strong', '', diagnostic.relative_path), make('span', '', diagnostic.message || diagnostic.code));
      list.append(item);
    }
    section.append(list);
    return section;
  }

  function emptyState(title, message) {
    const empty = make('section', 'empty-state');
    empty.append(make('h2', '', title));
    if (message) empty.append(make('p', '', message));
    return empty;
  }

  function renderUnavailable(project) {
    const section = emptyState('프로젝트를 열 수 없습니다');
    section.classList.add('empty-unavailable');
    const path = make('details', 'unavailable-path');
    path.append(make('summary', '', '경로 확인'), make('p', 'unavailable-root', project.root));
    const forget = button('목록에서 지우기', 'danger-button');
    forget.addEventListener('click', forgetUnavailable);
    section.append(path, forget, make('p', 'consequence-text', '프로젝트 파일은 유지됩니다.'));
    return section;
  }

  function commitView(content, focusKey, fallbackFocusKey) {
    elements.viewPanel.append(content);
    core.restoreFocusByKey(elements.viewPanel, focusKey, fallbackFocusKey);
    renderDiagrams();
  }

  function renderView(
    focusKey = document.activeElement?.closest('[data-focus-key]')?.dataset?.focusKey || null,
    fallbackFocusKey = null,
  ) {
    if (state.projectTransition && state.loading) return;
    // Changing the workspace grid first can reset the outgoing pane's scrollTop.
    const previousReader = byId('issue-reader');
    const previousList = elements.viewPanel.querySelector('.issue-table-wrap');
    if (previousList && previousList.dataset.project === state.selectedProjectId) {
      state.workPosition = {
        list: previousList.scrollTop,
        query: previousList.dataset.query,
        issue: previousReader?.dataset.issueId,
        reader: previousReader?.scrollTop,
        links: previousReader?.querySelector('.issue-links')?.open,
      };
    }
    updateContext();
    elements.viewPanel.replaceChildren();
    const project = selectedProject();
    if (!project) {
      commitView(emptyState('등록 프로젝트 없음', '이슈, 플랜 또는 스펙 추가 시 프로젝트가 등록됩니다.'), focusKey, fallbackFocusKey);
      return;
    }
    if (project.availability !== 'available') {
      commitView(renderUnavailable(project), focusKey, fallbackFocusKey);
      return;
    }
    if (state.view === 'architecture') {
      elements.viewPanel.append(globalThis.EmethArchitecture.reader);
      return;
    }
    if (state.loading && !state.index) {
      commitView(byId('loading-template').content.cloneNode(true), focusKey, fallbackFocusKey);
      return;
    }
    if (!state.index) {
      commitView(emptyState('프로젝트를 표시할 수 없음', '오류 상태를 확인한 뒤 다시 읽어 주세요.'), focusKey, fallbackFocusKey);
      return;
    }
    if (state.view === 'documents') {
      commitView(renderDocuments(), focusKey, fallbackFocusKey);
      elements.viewPanel.querySelector('.document-option[aria-pressed="true"]')?.scrollIntoView?.({block:'nearest'});
    }
    else if (state.view === 'flow') commitView(renderFlow(), focusKey, fallbackFocusKey);
    else {
      commitView(renderWork(), focusKey, fallbackFocusKey);
      const list = elements.viewPanel.querySelector('.issue-table-wrap');
      const saved = state.workPosition;
      if (list && saved?.query === list.dataset.query) list.scrollTop = saved.list;
      const reader = byId('issue-reader');
      if (reader && saved?.issue === state.selectedIssue) {
        const links = reader.querySelector('.issue-links');
        if (links) links.open = Boolean(saved.links);
        reader.scrollTop = saved.reader;
      } else if (reader) {
        byId(`issue-${state.selectedIssue}`)?.scrollIntoView?.({ block:'nearest' });
      }
    }
  }

  function updateTabs() {
    const tabs = [...elements.tabs.querySelectorAll('[role="tab"]')];
    for (const tab of tabs) {
      const selected = tab.dataset.view === (state.view === 'architecture' ? 'documents' : state.view);
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected) elements.viewPanel.setAttribute('aria-labelledby', tab.id);
    }
  }

  function activateTab(view, focus = false) {
    if (view === 'architecture' && selectedProject()?.availability !== 'available') view = 'documents';
    if (view === 'architecture' && state.view === view) return;
    const leftReader = state.view === 'architecture';
    if (leftReader) globalThis.EmethArchitecture.leave();
    state.view = view;
    updateProjectLocation(state.selectedProjectId);
    updateTabs();
    renderView();
    if (view === 'architecture') globalThis.EmethArchitecture.load(state.selectedProjectId);
    if (leftReader && !state.index && selectedProject()?.availability === 'available') loadIndex();
    else if (view === 'documents' && state.index && state.selectedDocument) loadDocument(state.selectedDocument);
    animateEntrance(elements.viewPanel);
    if (focus) elements.tabs.querySelector('[aria-selected="true"]')?.focus();
  }

  function animateEntrance(node) {
    motion.enter(node);
  }

  function formatDate(value, withTime = false) {
    if (!value) return '날짜 없음';
    const parsed = new Date(value);
    if (Number.isNaN(parsed.valueOf())) return String(value);
    return new Intl.DateTimeFormat('ko-KR', {
      dateStyle: 'medium', timeStyle: withTime && String(value).includes('T') ? 'short' : undefined,
    }).format(parsed);
  }

  function setWorkspaceInert(inert) {
    elements.workspace.inert = inert;
    elements.skipLink.inert = inert;
    if (inert) elements.workspace.setAttribute('aria-hidden', 'true');
    else elements.workspace.removeAttribute('aria-hidden');
  }

  function drawerFocusables() {
    return [...elements.panel.querySelectorAll('button, input, select, textarea, summary, a[href], [tabindex]')]
      .filter((node) => !node.disabled
        && node.tabIndex >= 0
        && !node.hidden
        && node.getAttribute('aria-hidden') !== 'true'
        && node.getClientRects().length > 0);
  }

  function containDrawerFocus(event) {
    const focusables = drawerFocusables();
    if (focusables.length === 0) {
      event.preventDefault();
      return;
    }
    const first = focusables[0];
    const last = focusables.at(-1);
    const active = document.activeElement;
    if (!elements.panel.contains(active)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    } else if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function setProjectPanelCollapsed(collapsed) {
    state.projectPanelCollapsed = Boolean(collapsed);
    motion.sidebar(state.projectPanelCollapsed);
    elements.shell.classList.toggle('project-panel-collapsed', state.projectPanelCollapsed);
    const label = state.projectPanelCollapsed ? '프로젝트 자세히 보기' : '프로젝트 간략히 보기';
    elements.panelToggle.setAttribute('aria-expanded', String(!state.projectPanelCollapsed));
    elements.panelToggle.setAttribute('aria-label', label);
    elements.panelToggle.title = label;
    elements.panelToggle.querySelector('.nav-label').textContent = label;
  }

  function openDrawer() {
    state.projectSearch = elements.projectSearch.value = '';
    renderProjects();
    state.drawerOpen = true;
    document.body.classList.add('drawer-open');
    elements.menu.setAttribute('aria-expanded', 'true');
    elements.menu.setAttribute('aria-label', '프로젝트 목록 닫기');
    elements.menu.dataset.tooltip = '프로젝트 목록 닫기';
    elements.panel.setAttribute('aria-hidden', 'false');
    elements.panel.inert = false;
    setWorkspaceInert(true);
    elements.projectSearch.focus();
  }

  function closeDrawer(returnFocus = true) {
    state.drawerOpen = false;
    document.body.classList.remove('drawer-open');
    elements.menu.setAttribute('aria-expanded', 'false');
    elements.menu.removeAttribute('aria-label');
    elements.menu.dataset.tooltip = '프로젝트 목록 열기';
    setWorkspaceInert(false);
    elements.panel.setAttribute('aria-hidden', 'true');
    elements.panel.inert = true;
    if (returnFocus) elements.menu.focus();
  }

  function applyTheme(theme) {
    const resolved = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = resolved;
    const next = resolved === 'dark' ? '라이트' : '다크';
    elements.theme.setAttribute('aria-label', `${next} 테마로 전환`);
    elements.theme.dataset.tooltip = `${next} 테마로 전환`;
    try { localStorage.setItem(STORAGE.theme, resolved); } catch { /* Optional preference. */ }
  }

  function applyAccent(value) {
    if (!/^#[0-9a-f]{6}$/i.test(value || '')) return;
    document.documentElement.style.setProperty('--accent', value);
    elements.accent.value = value;
    try { localStorage.setItem(STORAGE.accent, value); } catch { /* Optional preference. */ }
  }

  function setBackgroundMode(mode) {
    const image = mode === 'image' && state.backgroundUrl;
    document.documentElement.dataset.background = image ? 'image' : 'color';
    elements.backgroundMode.value = image ? 'image' : 'color';
    const label = state.backgroundUrl ? '배경 이미지 변경' : '배경 이미지 선택';
    elements.background.setAttribute('aria-label', label);
    elements.background.dataset.tooltip = label;
    try { localStorage.setItem(STORAGE.background, image ? 'image' : 'color'); } catch { /* Optional preference. */ }
  }

  function openPreferenceDatabase() {
    return new Promise((resolve, reject) => {
      if (!globalThis.indexedDB) {
        reject(new Error('IndexedDB를 사용할 수 없습니다.'));
        return;
      }
      const request = indexedDB.open('emeth-dashboard', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('preferences');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function storeBackground(blob) {
    const database = await openPreferenceDatabase();
    await new Promise((resolve, reject) => {
      const transaction = database.transaction('preferences', 'readwrite');
      transaction.objectStore('preferences').put(blob, 'background-image');
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
  }

  async function readBackground() {
    const database = await openPreferenceDatabase();
    const blob = await new Promise((resolve, reject) => {
      const transaction = database.transaction('preferences', 'readonly');
      const request = transaction.objectStore('preferences').get('background-image');
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
    database.close();
    return blob;
  }

  function applyBackgroundBlob(blob, activate = true) {
    if (!(blob instanceof Blob)) return;
    if (state.backgroundUrl) URL.revokeObjectURL(state.backgroundUrl);
    state.backgroundUrl = URL.createObjectURL(blob);
    document.documentElement.style.setProperty('--background-image', `url("${state.backgroundUrl}")`);
    if (activate) setBackgroundMode('image');
  }

  async function loadPreferences() {
    let theme, accent, backgroundMode;
    try {
      theme = localStorage.getItem(STORAGE.theme);
      accent = localStorage.getItem(STORAGE.accent);
      backgroundMode = localStorage.getItem(STORAGE.background);
    } catch { /* Use defaults when storage is unavailable. */ }
    applyTheme(theme || 'light');
    applyAccent((accent || '').replace(/^#3459e6$/i, '#c93686') || '#c93686');
    try {
      const blob = await readBackground();
      if (blob) applyBackgroundBlob(blob, false);
    } catch {
      // Color background remains fully usable when IndexedDB is unavailable.
    }
    setBackgroundMode(backgroundMode || 'color');
  }

  function bindEvents() {
    elements.projectSearch.addEventListener('keydown', event => {
      if (event.isComposing) return;
      const matches = elements.projectList.querySelectorAll('.project-option');
      if (event.key === 'Enter' && matches.length === 1) {
        event.preventDefault();
        matches[0].click();
      }
      if (event.key === 'ArrowDown' && matches.length) {
        event.preventDefault();
        matches[0].focus();
      }
    });
    elements.projectSearch.addEventListener('input', () => {
      state.projectSearch = elements.projectSearch.value;
      renderProjects();
    });
    elements.globalSearch.addEventListener('input', () => {
      state.globalSearch = elements.globalSearch.value;
      if (state.view === 'documents' && globalThis.matchMedia('(max-width: 760px)').matches) {
        state.selectedDocument = null;
        state.documentListCollapsed = false;
        updateProjectLocation(state.selectedProjectId);
      }
      if (state.view === 'work') {
        if (state.globalSearch && globalThis.matchMedia('(max-width: 760px)').matches) state.selectedIssue = null;
        state.workListCollapsed = false;
      }
      renderView();
    });
    elements.refresh.addEventListener('click', () => state.view === 'architecture' ? globalThis.EmethArchitecture.refresh() : loadIndex(true));
    elements.menu.addEventListener('click', openDrawer);
    elements.panelToggle.addEventListener('click', () => setProjectPanelCollapsed(!state.projectPanelCollapsed));
    document.querySelector('.appearance-settings summary').addEventListener('click', () => {
      if (state.projectPanelCollapsed) setProjectPanelCollapsed(false);
    });
    elements.close.addEventListener('click', () => closeDrawer(true));
    elements.scrim.addEventListener('click', () => closeDrawer(true));
    byId('document-collections').addEventListener('click', event => {
      const choice = event.target.closest('[data-collection]');
      if (choice) activateTab(choice.dataset.collection);
    });
    function selectProjectTab(view, focus) {
      if (view === 'work' && state.view === 'work' && state.selectedIssue) {
        selectIssue(null, state.selectedIssue);
        return;
      }
      if (state.returnTo?.view === view) { returnToSource(); return; }
      state.returnTo = null;
      activateTab(view === 'documents' && state.view !== 'documents' ? 'architecture' : view, focus);
    }
    elements.tabs.addEventListener('click', (event) => {
      const tab = event.target.closest('[role="tab"]');
      if (tab) selectProjectTab(tab.dataset.view);
    });
    elements.tabs.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      const tabs = [...elements.tabs.querySelectorAll('[role="tab"]')];
      const current = tabs.indexOf(document.activeElement);
      let next = current;
      if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else next = (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      event.preventDefault();
      selectProjectTab(tabs[next].dataset.view, true);
    });
    elements.projectList.addEventListener('keydown', (event) => {
      if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
      const options = [...elements.projectList.querySelectorAll('.project-option')];
      const current = options.indexOf(document.activeElement);
      let next = current;
      if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = options.length - 1;
      else next = Math.max(0, Math.min(options.length - 1, current + (event.key === 'ArrowDown' ? 1 : -1)));
      if (options[next]) {
        event.preventDefault();
        options[next].focus();
      }
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Tab' && state.drawerOpen) {
        containDrawerFocus(event);
        return;
      }
      if (event.key === 'Escape' && state.drawerOpen && event.target.tagName !== 'OPTION') closeDrawer(true);
      else if (event.key === 'Escape' && state.selectedIssue && event.target.closest?.('.issue-layout')) {
        selectIssue(null, state.selectedIssue);
      }
    });
    elements.theme.addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
    elements.backgroundMode.addEventListener('change', () => {
      if (elements.backgroundMode.value === 'image' && !state.backgroundUrl) {
        elements.backgroundFile.click();
        elements.backgroundMode.value = document.documentElement.dataset.background;
        return;
      }
      setBackgroundMode(elements.backgroundMode.value);
    });
    elements.background.addEventListener('click', () => elements.backgroundFile.click());
    elements.backgroundFile.addEventListener('change', async () => {
      const file = elements.backgroundFile.files?.[0];
      if (!file || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return;
      try {
        await storeBackground(file);
        applyBackgroundBlob(file);
        state.notice = '배경 이미지를 이 브라우저에 저장했습니다.';
        renderStatus();
      } catch (error) {
        setError(error, '배경 이미지를 저장하지 못했습니다.');
      }
      elements.backgroundFile.value = '';
    });
    elements.accent.addEventListener('input', () => applyAccent(elements.accent.value));

    document.addEventListener('visibilitychange', () => {
      if (state.view !== 'architecture' && document.visibilityState === 'visible' && selectedProject()?.availability === 'available') loadIndex(false, true);
    });
  }

  async function boot() {
    updateTabs();
    bindEvents();
    setProjectPanelCollapsed(state.projectPanelCollapsed);
    closeDrawer(false);
    renderProjects();
    renderView();
    await loadPreferences();
    try {
      state.health = await api('/api/v1/health');
    } catch (error) {
      setError(error, '서버 상태를 확인하지 못했습니다.');
      renderView();
      return;
    }
    renderStatus();
    await loadProjects();
    const designId = initialLocation.get('design');
    if (designId && state.view === 'documents' && state.index && state.selectedProjectId === initialLocation.get('project')) {
      await openDocument('design', designId, { file: initialLocation.get('file') ?? undefined });
    }
    globalThis.setInterval(() => {
      if (state.view !== 'architecture' && document.visibilityState === 'visible' && selectedProject()?.availability === 'available') loadIndex(false, true);
    }, 30000);
  }

  boot();
}());
