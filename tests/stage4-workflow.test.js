'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const test = require('node:test');
const { stage4Fixture } = require('./helpers/stage4-fixture');
const { routedSources } = require('./helpers/guide-route');
const { composeEmethPrompt, listExplicitOnlySkills } = require('../plugins/emeth-discipline/lib/rules-prompt');
const { headingAnchors } = require('../plugins/emeth-discipline/skills/architecture-memory/scripts/memory');

const root = path.resolve(__dirname, '../plugins/emeth-discipline');
const read = file => fs.readFileSync(path.join(root, file), 'utf8').trim();
const workflow = read('references/implementation/workflow.md');
const coordination = 'references/workflow/independent-work.md';
const roles = read(coordination);
const procedures = 'references/implementation/references/';
const playbooks = ['feature', 'bug-fix', 'refactoring'];
const guide = path.join(root, 'skills/get-it-done/scripts/guide.js');

function run(file, args, options = {}) {
  return spawnSync(process.execPath, [file, ...args], { encoding: 'utf8', windowsHide: true, ...options });
}

function output(file, args, options) {
  const result = run(file, args, options);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

function occurrences(body, fragment) {
  return body.split(fragment).length - 1;
}

test('a coupled feature route fits the preview with a long installation path', t => {
  const f = stage4Fixture(t);
  const installed = path.join(f.root, 'plugin with spaces ' + 'x'.repeat(Math.max(1, 100 - f.root.length)));
  fs.cpSync(root, installed, { recursive: true });
  const script = path.join(installed, path.relative(root, guide));
  const route = output(script, ['route', 'feature', '--coupled'], { cwd: f.home, env: f.env });
  const bytes = Buffer.byteLength(route);
  t.diagnostic(bytes + ' coupled feature bytes');
  assert.ok(bytes <= 9700, 'leave room for the tool wrapper in the visible preview');
  const wrapped = 'Command exited with code 0.\n\nCommand output:\n' + route;
  assert.ok(Buffer.byteLength(wrapped) < 9824, 'Antigravity must show the entire assignment');
  assert.equal(occurrences(route, installed.split(path.sep).join('/')), 1);
  assert.equal(occurrences(route, roles), 1);
  const blueprint = path.join(installed, procedures, 'blueprint.md');
  assert.deepEqual(routedSources(route, installed).flatMap(row => row.links).filter(link => link === blueprint),
    [blueprint], 'scale does not duplicate the shared structural guidance');
});

test('a longer profile with automatic records and changes since the architecture checkpoint fits every startup', t => {
  const f = stage4Fixture(t);
  const prefix = path.join(f.root, 'longer profile');
  const pluginRoot = path.join(prefix, 'installed');
  fs.cpSync(root, pluginRoot, { recursive: true });
  const cwd = path.join(prefix, 'project');
  fs.mkdirSync(path.join(cwd, '.emeth'), { recursive: true });
  const memory = path.join(cwd, 'docs/architecture/.architecture-memory');
  fs.mkdirSync(memory, { recursive: true });
  // Git hooks can export the parent checkout's repository and index.
  for (const key of Object.keys(f.env)) if (/^GIT_/i.test(key)) delete f.env[key];
  const git = (...args) => execFileSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid',
    '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', ...args],
    { cwd, env: f.env, encoding: 'utf8', windowsHide: true }).trim();
  git('init', '-q');
  git('commit', '-qm', 'checkpoint', '--allow-empty');
  const revision = git('rev-parse', 'HEAD');
  fs.writeFileSync(path.join(cwd, 'source.js'), 'module.exports = 1;\n');
  git('add', 'source.js');
  git('commit', '-qm', 'change');
  fs.writeFileSync(path.join(cwd, '.emeth/work-records.json'), '{"schema_version":1,"enabled":true}');
  fs.writeFileSync(path.join(memory, 'manifest.json'), JSON.stringify({
    schema_version: 2, managed: true, language: 'en', documents: [],
    git_checkpoint: { revision, branch_at_check: null, checked_at: new Date().toISOString() },
  }));
  const listed = listExplicitOnlySkills(pluginRoot);
  assert.ok(!listed.some(s => s.name === 'get-it-done'));
  const codex = { PLUGIN_ROOT: pluginRoot, PLUGIN_DATA: path.join(f.root, 'data') };
  for (const [host, model, overrides] of [
    ['codex', undefined, codex], ['codex', 'gpt-6.2-sol', codex], ['codex', 'gpt-6.3-astra', codex],
    ['claude', undefined, { CLAUDE_PLUGIN_ROOT: pluginRoot, CLAUDE_PLUGIN_DATA: path.join(f.root, 'claude-data') }],
    ['antigravity', undefined, { ANTIGRAVITY_APP_DATA_DIR: f.antigravityAppDataDir }],
  ]) {
    const agy = host === 'antigravity';
    const event = agy ? { hookEventName: 'SessionStart', conversationId: host, cwd }
      : { hook_event_name: 'SessionStart', source: 'startup', session_id: model || host, model, cwd };
    const result = JSON.parse(output(path.join(pluginRoot, agy ? 'hooks/antigravity.js' : 'hooks/run.js'), [], {
      cwd, env: { ...f.env, ...overrides }, input: JSON.stringify(event),
    }));
    const prompt = agy ? result.injectSteps[0].systemMessage.systemMessage : result.hookSpecificOutput.additionalContext;
    const portable = prompt.replaceAll(f.root, '<root>').replaceAll(f.root.split(path.sep).join('/'), '<root>');
    t.diagnostic(`${model || host}: ${Buffer.byteLength(portable)} portable startup bytes`);
    t.diagnostic(`${model || host}: ${Buffer.byteLength(prompt)} startup bytes with fixture paths`);
    assert.ok(Buffer.byteLength(portable) <= 8000);
    assert.ok(Buffer.byteLength(prompt) <= 8000, model || host);
    const longer = portable.replaceAll('<root>', 'x'.repeat(68));
    assert.ok(Buffer.byteLength(longer) <= 8000, (model || host) + ' startup with a longer fixture path');
    assert.match(prompt, /work-records\.md/);
    assert.match(prompt, /architecture-memory\/references\/retrieval\.md/);
    assert.match(prompt, /architecture-memory-manage/);
    if (!model) {
      const callback = JSON.parse(output(path.join(pluginRoot, 'hooks/work-records.js'), [], {
        cwd, env: { ...f.env, ...overrides, ...(agy && { ANTIGRAVITY_AGENT: '1' }) },
        input: JSON.stringify({ hook_event_name: 'SessionStart', source: 'startup', cwd }),
      })).hookSpecificOutput.additionalContext;
      const profile = 'x'.repeat(83);
      const entry = callback.replaceAll(prefix, profile).replaceAll(prefix.split(path.sep).join('/'), profile);
      assert.equal(occurrences(entry, profile), 2, 'both plugin and project paths use the long profile');
      assert.equal(entry.includes('--format codex-text'), host === 'codex');
      t.diagnostic(host + ': ' + entry.length + ' work-record callback chars at 83 bytes');
      assert.ok(entry.length <= 800, host);
    }
    assert.doesNotMatch(prompt, /implementation\/workflow\.md|playbooks\/|clarify-request/);
    for (const { name } of listed) assert.equal(occurrences(prompt, '- `' + name + '`:'), 1, name);
    assert.equal(occurrences(prompt, 'get-it-done'), 0);
    assert.doesNotMatch(prompt, /guide\.js|\/emeth-discipline:setup/);
    assert.doesNotMatch(prompt, /independent-work\.md|lite_test_author/);
    const worker = composeEmethPrompt({ pluginRoot, host, model, audience: 'subagent' });
    assert.doesNotMatch(worker, /get-it-done/);
  }
});

for (const [scenario, selections, extra] of [
  ['undecided', [], []],
  ['defer roles on mixed work', ['refactoring', 'bug-fix', '--defer-roles'], ['--coupled']],
  ['mixed', ['feature', 'bug-fix', 'feature', 'tailored'], []],
  ['large and coupled', ['feature'], ['--large', '--coupled']],
]) {
  test('route delivers all shared decisions and only selected bodies once: ' + scenario, () => {
    const result = output(guide, ['route', ...selections, ...extra]);
    const files = routedSources(result, root).map(source => source.file);
    assert.equal(files.length, new Set(files).size, 'one copy per routed file');
    const prose = text => text.replace(/\]\([^)]+\)/g, ']').replace(/\s+/g, ' ').trim();
    assert.equal(occurrences(prose(result), prose(workflow)), 1, 'complete decision source');
    assert.equal(occurrences(prose(result), prose(roles)), Number(!selections.includes('--defer-roles')), 'coordination body');
    for (const link of ['independent-work', 'large-change', ...playbooks]) {
      assert.ok(result.includes('/' + link + '.md'), 'available procedure: ' + link);
    }
    for (const type of playbooks) {
      const body = read(procedures + 'playbooks/' + type + '.md');
      assert.equal(occurrences(result, body), Number(selections.includes(type)), type);
    }
    const scale = read(procedures + 'large-change.md');
    assert.equal(occurrences(result, scale), Number(extra.length > 0), 'scale overlay');
    const code = read('references/implementation/references/code.md');
    assert.equal(occurrences(result, code), Number(selections.some(type => playbooks.includes(type))), 'shared quality guidance');
  });
}

test('unknown route input fails before emitting a partial plan', () => {
  for (const arg of ['../large-change', '--typo', 'constructor']) {
    const result = run(guide, ['route', 'feature', arg]);
    assert.notEqual(result.status, 0);
    assert.equal(result.stdout, '');
  }
});

test('workflow sources, execution guide and routed links resolve to existing files and headings', t => {
  const sources = [path.join(root, 'skills/rules/SKILL.md'), path.resolve(__dirname, '../docs/start-implementation-execution-skeleton.md')];
  for (const folder of ['skills/get-it-done', 'references/implementation', 'references/workflow']) {
    const base = path.join(root, folder);
    for (const name of fs.readdirSync(base, { recursive: true })) {
      if (name.endsWith('.md')) sources.push(path.join(base, name));
    }
  }
  let links = 0;
  let anchors = 0;
  function check(source, target) {
    const [file, anchor] = target.split('#');
    const destination = file ? path.resolve(path.dirname(source), file) : source;
    const label = path.relative(root, source) + ': ' + target;
    assert.ok(fs.existsSync(destination), label);
    links++;
    if (anchor) {
      assert.ok(headingAnchors(fs.readFileSync(destination, 'utf8')).has(decodeURIComponent(anchor)), label);
      anchors++;
    }
  }
  for (const source of sources) {
    const body = fs.readFileSync(source, 'utf8');
    for (const [, target] of body.matchAll(/\]\(([^)]+)\)/g)) check(source, target);
    for (const [, target] of body.matchAll(/<plugin-root>\/([\w.\/-]+\.(?:md|js))/g)) check(source, path.join(root, target));
    for (const [, target] of body.matchAll(/`(references\/[^\s`]+\.md)`/g)) check(source, target);
  }
  for (const args of [[], [...playbooks, '--coupled']]) {
    for (const { file, links } of routedSources(output(guide, ['route', ...args]), root)) {
      assert.ok(path.isAbsolute(file), file);
      for (const target of links) {
        assert.ok(path.isAbsolute(target), target);
        check(file, target);
      }
    }
  }
  t.diagnostic(`${sources.length} sources, ${links} links, ${anchors} anchors`);
});
