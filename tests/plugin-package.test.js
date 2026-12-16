'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const { hostIndependentEnv } = require('./helpers/host-environment');
const { parse } = require('yaml');

const repoRoot = path.resolve(__dirname, '..');
const codex = JSON.parse(fs.readFileSync(path.join(repoRoot, '.agents/plugins/marketplace.json'), 'utf8'));
const claude = JSON.parse(fs.readFileSync(path.join(repoRoot, '.claude-plugin/marketplace.json'), 'utf8'));
const packageRoot = path.resolve(repoRoot, codex.plugins[0].source.path);

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'emeth-package-'));
  const plugin = path.join(root, 'installed');
  const project = path.join(root, 'project');
  fs.cpSync(packageRoot, plugin, { recursive: true });
  fs.mkdirSync(project);
  t.after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 10 }));
  const env = {
    ...hostIndependentEnv(), APPDATA: path.join(root, 'config'), XDG_CONFIG_HOME: path.join(root, 'config'),
    HOME: path.join(root, 'home'), USERPROFILE: path.join(root, 'home'),
    PLUGIN_ROOT: plugin, PLUGIN_DATA: path.join(root, 'data'),
  };
  function run(relative, args = [], input, overrides = {}) {
    const result = spawnSync(process.execPath, [path.join(plugin, relative), ...args], {
      cwd: project, env: { ...env, ...overrides }, input, encoding: 'utf8', windowsHide: true,
    });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  }
  return { root, plugin, project, env, run };
}

test('both marketplaces install the same plugin package', () => {
  assert.equal(codex.plugins[0].source.path, './plugins/emeth-discipline');
  assert.equal(path.resolve(repoRoot, claude.plugins[0].source), packageRoot);
});

test('all three native manifests have matching identities and Antigravity ships only the supported hooks', t => {
  const { checkVersions } = require('../scripts/check-versions');
  const f = fixture(t);
  const codex = JSON.parse(fs.readFileSync(path.join(f.plugin, '.codex-plugin/plugin.json'), 'utf8'));
  const manifestPath = path.join(f.plugin, '.antigravity-plugin/plugin.json');
  const agy = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  for (const key of ['name', 'version', 'author', 'homepage', 'repository', 'license']) assert.deepEqual(agy[key], codex[key]);
  assert.equal(agy.logo, 'assets/icon.svg');
  assert.ok(fs.existsSync(path.join(f.plugin, agy.logo)));
  assert.equal(checkVersions(f.plugin), codex.version);
  for (const key of ['name', 'version']) {
    fs.writeFileSync(manifestPath, JSON.stringify({ ...agy, [key]: 'different' }));
    assert.throws(() => checkVersions(f.plugin), /plugin names and versions must match/);
  }
  fs.writeFileSync(manifestPath, JSON.stringify(agy));
  const hooks = JSON.parse(fs.readFileSync(path.join(f.plugin, 'hooks.json'), 'utf8'))[agy.name];
  assert.deepEqual(hooks, {
    SessionStart: [{ type: 'command', command: 'node ./hooks/antigravity.js', timeout: 20 }],
    PreInvocation: [{ type: 'command', command: 'node ./hooks/antigravity.js', timeout: 10 }],
  });
  const env = { ...f.env, PLUGIN_DATA: '', ANTIGRAVITY_AGENT: '1', ANTIGRAVITY_APP_DATA_DIR: path.join(f.root, 'agy-app') };
  function run(event, input) {
    const result = spawnSync(hooks[event][0].command, {
      shell: true, cwd: f.plugin, env, encoding: 'utf8',
      input: JSON.stringify({ hookEventName: event, cwd: f.project, conversationId: 'main', rootConversationId: 'main', ...input }),
    });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  }
  const start = run('SessionStart');
  assert.match(start.injectSteps[0].systemMessage.systemMessage, /name the skill when suggesting one/);
  const pre = run('PreInvocation', { invocationNum: 0, lastUserInput: '/emeth-discipline:design' });
  assert.match(pre.injectSteps[0].systemMessage.systemMessage, /Next design number: DESIGN-0001/);
  assert.deepEqual(run('PreInvocation', { invocationNum: 0, lastUserInput: '/emeth-discipline:design' }), {});
  assert.ok(fs.existsSync(path.join(env.ANTIGRAVITY_APP_DATA_DIR, 'emeth-plugin-state', 'antigravity-turns')));
});

test('copied Antigravity hook runs under an ESM workspace', t => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.root, 'package.json'), JSON.stringify({ type: 'module' }));
  const result = f.run('hooks/antigravity.js', [], JSON.stringify({
    hookEventName: 'SessionStart', cwd: f.project, conversationId: 'esm-session', rootConversationId: 'esm-session',
  }), { ANTIGRAVITY_AGENT: '1', ANTIGRAVITY_APP_DATA_DIR: path.join(f.root, 'agy-app') });
  assert.match(result.injectSteps[0].systemMessage.systemMessage, /name the skill when suggesting one/);
});

test('Codex skill metadata keeps invocation policies and the get-it-done entry', () => {
  for (const [name, implicit] of [
    ['explore', true], ['design', true], ['review', true], ['architecture-memory', true],
    ['architecture-memory-manage', true], ['intent', true], ['architecture-audit', true], ['breakthrough', false],
    ['get-it-done', false], ['clarify-request', true],
    ['issue-ledger', true], ['settings', false], ['setup', false], ['test-harness-builder', true],
    ['correct', true], ['reflect', false],
    ['sharpen', false], ['make-skill', true], ['../codex-skills/adaptive-reasoning', false],
  ]) {
    const metadata = parse(fs.readFileSync(path.join(packageRoot, 'skills', name, 'agents/openai.yaml'), 'utf8'));
    assert.equal(metadata.policy.allow_implicit_invocation, implicit, name);
    assert.ok(metadata.interface.default_prompt.includes('$' + path.basename(name)), name);
  }
  for (const name of ['breakthrough', 'get-it-done', 'reflect', 'settings', 'setup']) {
    const skill = fs.readFileSync(path.join(packageRoot, 'skills', name, 'SKILL.md'), 'utf8');
    const metadata = parse(skill.split('---', 2)[1]);
    assert.equal(metadata.name, name);
    assert.equal(metadata['disable-model-invocation'], true, name);
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(packageRoot, '.codex-plugin/plugin.json'), 'utf8'));
  assert.deepEqual(manifest.skills, ['./skills/', './codex-skills/']);
  const claudeManifest = JSON.parse(fs.readFileSync(path.join(packageRoot, '.claude-plugin/plugin.json'), 'utf8'));
  assert.deepEqual(fs.readdirSync(path.join(packageRoot, 'agents')).sort(),
    ['emeth-no-glob-grep.md', 'emeth-no-glob.md', 'emeth-no-grep.md', 'emeth.md']);
  assert.equal(claudeManifest.skills, undefined, 'Claude Code scans only the shared skills/ directory');
  assert.ok(manifest.interface.defaultPrompt.length <= 3);
  assert.ok(manifest.interface.defaultPrompt.every(prompt => prompt.length <= 128));
  for (const prompt of manifest.interface.defaultPrompt) {
    const [, name] = /^\/emeth-discipline:([\w-]+) /.exec(prompt) || [];
    assert.ok(name, prompt);
    const skill = fs.readFileSync(path.join(packageRoot, 'skills', name, 'SKILL.md'), 'utf8');
    assert.notEqual(parse(skill.split('---', 2)[1])['user-invocable'], false, name);
  }
  assert.ok(manifest.interface.defaultPrompt.some(prompt => prompt.startsWith('/emeth-discipline:get-it-done ')));
});

test('isolated package delivers host rules and numbering through its hook CLI', t => {
  const f = fixture(t);
  fs.mkdirSync(path.join(f.project, '.emeth'));
  const memory = path.join(f.project, 'docs/architecture/.architecture-memory');
  fs.mkdirSync(memory, { recursive: true });
  fs.writeFileSync(path.join(memory, 'manifest.json'), JSON.stringify({
    schema_version: 2, managed: true, language: 'en',
    git_checkpoint: { revision: null, branch_at_check: null, checked_at: null }, documents: [],
  }));
  const variants = [
    ['codex', undefined, 'codex.md'],
    ['codex', 'gpt-6.2-sol', 'codex-gpt-6.2.md'],
    ['codex', 'gpt-6.3-astra', 'codex-gpt-6.3-astra.md'],
    ['claude', undefined, 'claude-code.md'],
  ];
  for (const [, , file] of variants) {
    fs.appendFileSync(path.join(f.plugin, 'skills/rules', file), `\n\nFixture: ${file}`);
  }
  for (const [host, model, file] of variants) {
    const overrides = host === 'claude' ? {
      PLUGIN_ROOT: undefined, PLUGIN_DATA: undefined,
      CLAUDE_PLUGIN_ROOT: f.plugin, CLAUDE_PLUGIN_DATA: path.join(f.root, 'claude-data'),
    } : {};
    const result = f.run('hooks/run.js', [], JSON.stringify({
      hook_event_name: 'SessionStart', source: 'startup', cwd: f.project, session_id: model || host, model,
    }), overrides);
    const context = result.hookSpecificOutput.additionalContext;
    assert.match(context, /## Work records/);
    assert.match(context, /architecture-memory\/references\/retrieval\.md/);
    // Keep the startup budget independent of the machine's temporary directory.
    const portable = context.replaceAll(f.root, '<root>').replaceAll(f.root.split(path.sep).join('/'), '<root>');
    const bytes = Buffer.byteLength(portable);
    assert.ok(bytes <= 8000, `${file}: ${bytes} startup bytes`);
    const reports = host === 'claude' ? 'reports.md' : 'codex-reports.md';
    assert.ok(context.includes(`<rules-refs>/${reports}`));
    assert.equal(context.includes('<rules-refs>/codex-code-explanations.md'), host === 'codex');
    const uiRules = host === 'claude' ? 'ui-design.md' : 'ui-design-codex.md';
    assert.ok(context.includes(`\`<rules-refs>\` = \`${path.join(f.plugin, 'skills/rules/references')}\``));
    assert.ok(context.includes(`\`<rules-refs>/${uiRules}\``));
    assert.deepEqual(context.match(/^Fixture: .+$/gm), [`Fixture: ${file}`]);
  }
  const number = f.run('hooks/run.js', [], JSON.stringify({
    hook_event_name: 'UserPromptSubmit', prompt: '/emeth-discipline:design',
    cwd: f.project, session_id: 'number',
  }));
  assert.deepEqual(number.hookSpecificOutput.additionalContext.match(/\b(?:DESIGN|PL)-\d{4,}\b/g), ['DESIGN-0001']);

  fs.writeFileSync(path.join(f.project, '.emeth/work-records.json'), '{"schema_version":1,"enabled":true}');
  const notice = f.run('hooks/work-records.js', [], JSON.stringify({ hook_event_name:'SessionStart', source:'startup', cwd:f.project }));
  const entry = notice.hookSpecificOutput.additionalContext;
  t.diagnostic(entry.length + ' work-record callback chars');
  assert.ok(entry.length <= 800);
  const command = entry.split('\n').find(line => line.startsWith('node '));
  assert.ok(command, 'Installed callback supplies an executable record entry');
  const queried = spawnSync(process.platform === 'win32' ? 'powershell.exe' : '/bin/sh',
    process.platform === 'win32' ? ['-NoProfile','-NonInteractive','-Command',command] : ['-c',command],
    {cwd:f.project,env:f.env,encoding:'utf8',windowsHide:true});
  assert.equal(queried.status,0,queried.stderr);
  assert.match(queried.stdout,/Context status/);
});

test('isolated package writes and reads a Design with its bundled dependencies', t => {
  const f = fixture(t);
  const body = '# 알림 설계\n\n저장 완료 후 알린다.\n';
  const created = f.run('writers/document-writer.js', [
    'create', '--project-root', f.project, '--title', '알림 설계', '--slug', 'notification', '--memory', 'off',
  ], body);
  assert.equal(created.write.id, 'DESIGN-0001');
  const read = f.run('writers/document-writer.js', ['read', '--project-root', f.project, '--id', 'DESIGN-0001']);
  assert.equal(read.id, 'DESIGN-0001');
  assert.ok(read.text.includes(body));
  fs.mkdirSync(path.join(f.project, '.emeth/issues'), { recursive: true });
  const issues = spawnSync(process.execPath, [path.join(f.plugin, 'skills/issue-ledger/scripts/issue-ledger.js'), 'validate'], {
    cwd: f.project, env: f.env, encoding: 'utf8', windowsHide: true,
  });
  assert.equal(issues.status, 0, issues.stderr);
});

test('isolated checkpoint CLI clears resolved pending items without losing decisions or reads', t => {
  const f = fixture(t);
  const state = path.join(f.root, 'work-context.json');
  const file = path.join(f.project, 'source.txt');
  fs.writeFileSync(file, 'Baseline source');
  const run = args => f.run('lib/work-context.js', [...args, '--state', state]);
  run(['read', '--path', file]);
  run(['checkpoint', '--stage', 'verification', '--decision', 'Keep the public contract', '--pending', 'Fix failing test']);
  const completed = run(['checkpoint', '--stage', 'completed', '--clear-pending']);
  assert.deepEqual(completed, { stage: 'completed', decisions: ['Keep the public contract'], pending: [] });
  assert.deepEqual(run(['status']).progress, completed);
  assert.equal(run(['read', '--path', file]).status, 'unchanged');
  const before = fs.readFileSync(state);
  for (const args of [['checkpoint', '--clear-pending', '--pending', 'Still open'], ['read', '--clear-pending', '--path', file]]) {
    const result = spawnSync(process.execPath, [path.join(f.plugin, 'lib/work-context.js'), ...args, '--state', state],
      { cwd: f.project, env: f.env, encoding: 'utf8', windowsHide: true });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /--clear-pending requires checkpoint without --pending/);
    assert.deepEqual(fs.readFileSync(state), before);
  }
});

test('isolated package starts its dashboard and serves packaged assets', async t => {
  const f = fixture(t);
  const control = require(path.join(f.plugin, 'dashboard/control.js'));
  const directory = path.join(f.root, 'dashboard-state');
  try {
    const running = await control.startServer({ directory, port: 0, startTimeoutMs: 15000 });
    assert.equal(running.ok, true, JSON.stringify(running));
    assert.equal(running.version, JSON.parse(fs.readFileSync(path.join(f.plugin, '.codex-plugin/plugin.json'), 'utf8')).version);
    const origin = `http://127.0.0.1:${running.port}`;
    for (const [route, file] of [
      [`/?expected_version=${running.version}`, 'dashboard.html'],
      ['/dashboard?project=11111111-1111-4111-8111-111111111111', 'dashboard.html'],
      ['/architecture?project=11111111-1111-4111-8111-111111111111&document=system-context', 'dashboard.html'],
    ]) {
      const page = await fetch(origin + route);
      assert.equal(page.status, 200, route);
      assert.equal(await page.text(), fs.readFileSync(path.join(f.plugin, 'dashboard/assets', file), 'utf8'));
    }
    for (const asset of ['core.js', 'motion.js', 'app.js', 'architecture.js', 'diagrams.js', 'styles.css', 'vendor/pele.global.js']) {
      const response = await fetch(`${origin}/${asset}`);
      assert.equal(response.status, 200, asset);
      assert.equal(await response.text(), fs.readFileSync(path.join(f.plugin, 'dashboard/assets', asset), 'utf8'));
    }
    for (const asset of ['inbox.js', 'inbox.css']) {
      assert.equal((await fetch(`${origin}/${asset}`)).status, 404, asset);
    }
    const font = await fetch(`${origin}/fonts/PretendardVariable.woff2`);
    assert.equal(font.status, 200);
    assert.equal(font.headers.get('content-type'), 'font/woff2');
    const bytes = Buffer.from(await font.arrayBuffer());
    assert.equal(bytes.subarray(0, 4).toString(), 'wOF2');
    assert.equal(bytes.length, fs.statSync(path.join(f.plugin, 'dashboard/assets/fonts/PretendardVariable.woff2')).size);
  } finally {
    await control.stopServer({ directory });
  }
});
