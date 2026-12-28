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
  fs.appendFileSync(path.join(f.plugin, 'skills/rules/antigravity.md'), '\nFixture: antigravity.md\n');
  const start = run('SessionStart');
  assert.match(start.injectSteps[0].systemMessage.systemMessage, /^Fixture: antigravity\.md$/m);
  const pre = run('PreInvocation', { invocationNum: 0, lastUserInput: '/emeth-discipline:design' });
  assert.match(pre.injectSteps[0].systemMessage.systemMessage, /Next design number: DESIGN-0001/);
  assert.deepEqual(run('PreInvocation', { invocationNum: 0, lastUserInput: '/emeth-discipline:design' }), {});
  assert.ok(fs.existsSync(path.join(env.ANTIGRAVITY_APP_DATA_DIR, 'emeth-plugin-state', 'antigravity-turns')));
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
    assert.match(context, /work-records\.md/);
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
