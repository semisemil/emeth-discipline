'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const test = require('node:test');
const { hostIndependentEnv } = require('./helpers/host-environment');
const codexRules = '# Shared fixture rules\nCodex fixture rules';

const pluginRoot = path.resolve(__dirname, '../plugins/emeth-discipline');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'emeth-hooks-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 10 }));
  const plugin = path.join(root, 'plugin');
  fs.cpSync(pluginRoot, plugin, { recursive: true });
  fs.writeFileSync(path.join(plugin, 'skills/rules/SKILL.md'), '# Shared fixture rules\nApply the rules for the host running this conversation: fixture');
  fs.writeFileSync(path.join(plugin, 'skills/rules/codex.md'), 'Codex fixture rules');
  fs.writeFileSync(path.join(plugin, 'skills/rules/claude-code.md'), 'Claude fixture rules');
  const env = {
    ...hostIndependentEnv(), HOME: root, USERPROFILE: root, PLUGIN_ROOT: plugin,
    APPDATA: path.join(root, 'config'), XDG_CONFIG_HOME: path.join(root, 'config'),
    PLUGIN_DATA: path.join(root, 'plugin-data'),
  };
  const write = (name, text) => {
    const target = path.join(root, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
  };
  const memory = () => {
    write('docs/architecture/.architecture-memory/manifest.json', JSON.stringify({
      schema_version: 2, managed: true, language: 'en',
      git_checkpoint: { revision: null, branch_at_check: null, checked_at: null }, documents: [],
    }));
  };
  const run = (event, options = {}) => spawnSync(process.execPath, [path.join(plugin, 'hooks/run.js')], {
    encoding: 'utf8', windowsHide: true, env: { ...env, ...options.env },
    input: JSON.stringify({ cwd: root, session_id: 'session-a', hook_event_name: 'UserPromptSubmit', ...event }),
  });
  return { root, plugin, env, write, memory, run };
}

function output(result) {
  assert.equal(result.status, 0, result.stderr);
  return result.stdout ? JSON.parse(result.stdout) : {};
}

test('Antigravity identity takes precedence over plugin compatibility variables and resolves its state paths', () => {
  const host = require('../plugins/emeth-discipline/lib/host');
  const app = path.join(os.tmpdir(), 'agy-app');
  const data = path.join(os.tmpdir(), 'agy-data');
  const home = path.join(os.tmpdir(), 'agy-home');
  for (const signals of [
    { ANTIGRAVITY_AGENT: '1' },
    { ANTIGRAVITY_CONVERSATION_ID: 'chat' },
    { ANTIGRAVITY_APP_DATA_DIR: app },
  ]) {
    const env = { PLUGIN_ROOT: pluginRoot, PLUGIN_DATA: data, CODEX_THREAD_ID: 'codex', ...signals };
    assert.equal(host.name(env), 'antigravity');
    assert.equal(host.dataDir({ env }), data);
    assert.equal(host.logDir({ env, homeDir: home }), path.join(data, 'log'));
  }
  const workspace = { ANTIGRAVITY_APP_DATA_DIR: app, PLUGIN_ROOT: pluginRoot };
  assert.equal(host.dataDir({ env: workspace }), path.join(app, 'emeth-plugin-state'));
  assert.equal(host.logDir({ env: workspace }), path.join(app, 'emeth-plugin-state', 'log'));
  const noData = { ANTIGRAVITY_AGENT: '1', CLAUDE_PLUGIN_DATA: data };
  assert.equal(host.dataDir({ env: noData }), null);
  assert.equal(host.dataDir({ env: noData, temporaryFallback: true }), path.join(os.tmpdir(), 'emeth-antigravity-plugin-state'));
  assert.equal(host.logDir({ env: noData, homeDir: home }), path.join(home, '.gemini', 'antigravity-cli', 'log'));
  assert.equal(host.name({ PLUGIN_ROOT: pluginRoot, ANTIGRAVITY_AGENT: '0' }), 'codex');
  assert.equal(host.name({ CLAUDE_PLUGIN_ROOT: pluginRoot }), 'claude');
});

test('Antigravity native hooks deliver distinct main and subagent rules and process each transcript turn once', async t => {
  const f = fixture(t);
  f.write('plugin/skills/rules/antigravity.md', 'Antigravity fixture rules\n<!-- main-only -->\nMain fixture rules\n<!-- /main-only -->\n<!-- subagent-only -->\nWorker fixture rules\n<!-- /subagent-only -->\n');
  f.write('.emeth/work-records.json', '{"schema_version":1,"enabled":true}');
  const transcriptPath = path.join(f.root, 'transcript_full.jsonl');
  const prompt = '/emeth-discipline:design Inspect the result';
  const env = f.env;
  function call(event) {
    return output(spawnSync(process.execPath, [path.join(f.plugin, 'hooks/antigravity.js')], {
      cwd: f.plugin, env, encoding: 'utf8',
      input: JSON.stringify({
        cwd: f.root, modelName: 'pro', conversationId: 'main', rootConversationId: 'main',
        transcriptPath, ...event,
      }),
    }));
  }
  const context = response => response.injectSteps?.[0]?.systemMessage?.systemMessage;
  const main = context(call({ hookEventName: 'SessionStart' }));
  const worker = context(call({ hookEventName: 'SessionStart', conversationId: 'worker' }));
  assert.match(main, /Antigravity fixture rules\nMain fixture rules/);
  assert.doesNotMatch(main, /Worker fixture rules|Codex fixture rules/);
  assert.match(worker, /Antigravity fixture rules\nWorker fixture rules/);
  assert.doesNotMatch(worker, /Main fixture rules/);
  for (const text of [main, worker]) assert.match(text, /automatic work records: enabled/);

  f.write('transcript_full.jsonl', JSON.stringify({ type: 'USER_INPUT', step_index: 0 }) + '\n');
  const submit = (event = {}) => call({ hookEventName: 'PreInvocation', invocationNum: 0, lastUserInput: prompt, ...event });
  assert.deepEqual(submit({ conversationId: 'worker' }), {});
  assert.deepEqual(submit({ invocationNum: 1 }), {});
  assert.deepEqual(submit({ lastUserInput: '' }), {});
  const first = context(submit());
  assert.match(first, /Next design number: DESIGN-0001/);
  assert.ok(first.includes(path.join(env.PLUGIN_DATA, 'request-sources', 'main', 'step-0', 'input.md')));
  assert.equal(fs.readFileSync(path.join(env.PLUGIN_DATA, 'request-sources', 'main', 'step-0', 'input.md'), 'utf8'), prompt);
  fs.appendFileSync(transcriptPath, '{"type":"TOOL_RESULT","step_index":6}\n');
  assert.deepEqual(submit({ initialNumSteps: 6 }), {}, 'Reactive wakeup is not a new user turn');
  fs.appendFileSync(transcriptPath, '{"type":"USER_INPUT","step_index":7}\n{"partial":');
  const second = context(submit({ initialNumSteps: 7 }));
  assert.match(second, /Next design number: DESIGN-0001/);
  assert.ok(second.includes(path.join(env.PLUGIN_DATA, 'request-sources', 'main', 'step-7', 'input.md')));
  assert.deepEqual(submit(), {});
  assert.match(context(submit({ conversationId: 'other', rootConversationId: 'other' })), /Next design number/);
  const fallbackEvent = { transcriptPath: undefined, conversationId: 'fallback', rootConversationId: 'fallback' };
  const initial = context(submit(fallbackEvent));
  assert.match(initial, /Next design number/);
  assert.deepEqual(submit({ ...fallbackEvent, initialNumSteps: 8 }), {});
  const changed = context(submit({ ...fallbackEvent, lastUserInput: prompt + ' again' }));
  const repeated = context(submit(fallbackEvent));
  assert.match(changed, /Next design number/);
  assert.match(repeated, /Next design number/);
  assert.notEqual(initial, repeated, 'Nonconsecutive prompts must not share a fallback task ID');
  assert.deepEqual(submit({ transcriptPath: undefined }), {}, 'A missing transcript does not repeat a known turn');

  // Two independent hook processes must not both handle the same conversation turn.
  const concurrent = () => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(f.plugin, 'hooks/antigravity.js')], { cwd: f.plugin, env, windowsHide: true });
    let stdout = '', stderr = '';
    child.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk; });
    child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', status => resolve({ status, stdout, stderr }));
    child.stdin.end(JSON.stringify({
      hookEventName: 'PreInvocation', invocationNum: 0, lastUserInput: prompt,
      cwd: f.root, conversationId: 'concurrent', rootConversationId: 'concurrent', transcriptPath,
    }));
  });
  const responses = (await Promise.all([concurrent(), concurrent()])).map(output);
  assert.equal(responses.filter(response => context(response)).length, 1);
  assert.equal(responses.filter(response => !Object.keys(response).length).length, 1);
});

test('Antigravity prompt composition selects only its host and audience rules and avoids slash-command suggestions', () => {
  const { composeEmethPrompt, rulesFile } = require('../plugins/emeth-discipline/lib/rules-prompt');
  assert.equal(rulesFile('antigravity', 'gpt-6.2-sol'), 'antigravity.md');
  const main = composeEmethPrompt({ host: 'antigravity', audience: 'main', records: false });
  const worker = composeEmethPrompt({ host: 'antigravity', audience: 'subagent', records: false });
  assert.match(main, /Ask one concise question and wait only for dependent work/);
  assert.doesNotMatch(main, /Return missing material information/);
  assert.match(main, /name the skill when suggesting one\./);
  assert.doesNotMatch(main, /include `\/emeth-discipline:<name>` when suggesting one/);
  assert.match(worker, /Return missing material information/);
  assert.doesNotMatch(worker, /Ask one concise question and wait only for dependent work|Next-step skills/);
  for (const [host, model, file] of [
    ['antigravity', undefined, 'antigravity.md'],
    ['codex', undefined, 'codex.md'],
    ['codex', 'gpt-6.2-sol', 'codex-gpt-6.2.md'],
    ['codex', 'gpt-6.3-astra', 'codex-gpt-6.3-astra.md'],
    ['claude', undefined, 'claude-code.md'],
  ]) {
    // Check delivery of the entire user-facing question policy, not its wording.
    const source = fs.readFileSync(path.join(pluginRoot, 'skills/rules', file), 'utf8');
    const continuation = source.split(/^## .*continuation\s*$/im)[1];
    const questions = continuation.match(/<!-- main-only -->([\s\S]*?)<!-- \/main-only -->/)[1].trim();
    const primary = composeEmethPrompt({ host, model, audience: 'main', records: false });
    const delegated = composeEmethPrompt({ host, model, audience: 'subagent', records: false });
    assert.ok(primary.includes(questions), file);
    for (const line of questions.split(/\r?\n/).filter(Boolean)) assert.ok(!delegated.includes(line), file);
    if (host !== 'antigravity') assert.match(primary, /include `\/emeth-discipline:<name>` when suggesting one/);
  }
  const claudeSubagent = composeEmethPrompt({ host: 'claude', audience: 'subagent', records: false });
  assert.match(claudeSubagent, /Aim for 1,000 generated tokens for your assignment/);
  assert.doesNotMatch(composeEmethPrompt({ host: 'claude', audience: 'main', records: false }), /Aim for 1,000 generated tokens/);
  assert.doesNotMatch(composeEmethPrompt({ host: 'codex', audience: 'subagent', records: false }), /Aim for 1,000 generated tokens/);
  assert.doesNotMatch(worker, /Aim for 1,000 generated tokens/);
});

function requestSource(response) {
  const context = response.hookSpecificOutput?.additionalContext || '';
  const source = context.split('\n').find(line => line.startsWith('Current request source: '))?.slice('Current request source: '.length);
  assert.ok(source, 'The workflow receives an original request path');
  assert.ok(path.isAbsolute(source));
  return source;
}

test('numbering and memory notices compose independently, including a failed number lookup', (t) => {
  const f = fixture(t); f.memory();
  const response = output(f.run({ prompt: '/emeth-discipline:design' }));
  assert.match(response.hookSpecificOutput.additionalContext, /\bDESIGN-0001\b/);
  assert.match(response.hookSpecificOutput.additionalContext, /connected at "docs\/architecture" via its managed manifest/);
  const issues = path.join(f.root, '.emeth/issues');
  fs.mkdirSync(issues, { recursive: true });
  const preload = path.join(f.root, 'deny-issue-read.cjs');
  fs.writeFileSync(preload, `const fs = require('node:fs'); const read = fs.readdirSync;
    fs.readdirSync = (file, ...args) => {
      if (file === ${JSON.stringify(issues)}) throw Object.assign(new Error('Issue read denied'), { code: 'EACCES' });
      return read(file, ...args);
    };`);
  const fallback = output(f.run({ session_id: 'session-b', prompt: '/emeth-discipline:issue-ledger' }, {
    env: { NODE_OPTIONS: '--require ' + JSON.stringify(preload) },
  }));
  assert.match(fallback.hookSpecificOutput.additionalContext, /connected at "docs\/architecture"/);
  assert.doesNotMatch(fallback.hookSpecificOutput.additionalContext, /\bPL-\d{4,}\b/);
  const entry = JSON.parse(fs.readFileSync(path.join(f.root, '.codex/log/emeth-hook.log'), 'utf8').trim());
  assert.equal(entry.hook, 'next-document-number');
  assert.equal(entry.code, 'EACCES');
  assert.equal(entry.filePath, issues);
});

test('Design and Issue number notices use the parent project until a nested Git root', t => {
  const f = fixture(t);
  f.write('.emeth/designs/DESIGN-0007-existing/DESIGN.md', '# Existing Design');
  const template = fs.readFileSync(path.join(f.plugin, 'skills/issue-ledger/assets/templates/issue-objective.json'), 'utf8');
  const issue = JSON.parse(template.replace(/REPLACE: [^"]*/g, 'Numbering'));
  issue.identity.id = 'PL-0011';
  issue.created_at = issue.updated_at = '2026-08-17T00:00:00.000Z';
  f.write('.emeth/issues/PL-0011.json', JSON.stringify(issue));
  const working = path.join(f.root, 'src', 'ui');
  const nested = path.join(working, 'embedded');
  fs.mkdirSync(path.join(nested, '.git'), { recursive: true });
  fs.mkdirSync(path.join(nested, 'src'));
  const request = (cwd, skill) => output(f.run({ cwd, prompt: `/emeth-discipline:${skill}` })).hookSpecificOutput.additionalContext;
  for (const cwd of [f.root, working]) {
    assert.match(request(cwd, 'design'), /Next design number: DESIGN-0008/);
    assert.match(request(cwd, 'issue-ledger'), /Next issue number: PL-0012/);
  }
  assert.match(request(path.join(nested, 'src'), 'design'), /Next design number: DESIGN-0001/);
  assert.match(request(path.join(nested, 'src'), 'issue-ledger'), /Next issue number: PL-0001/);
});

test('Codex workflow commands preserve the exact request without a Design number', (t) => {
  const f = fixture(t);
  for (const [index, invocation] of ['/emeth-discipline:get-it-done', '$emeth-discipline:get-it-done'].entries()) {
    const prompt = `${invocation}\r\n상태는 \`new\`, \`done\`, \`failed\`입니다.\r\n[계약](docs/contract.md)와 "원문"\\literal, 🧪을 유지하세요.  \n`;
    const input = { session_id: `session-${index}`, turn_id: 'turn-a', prompt };
    const response = output(f.run(input));
    assert.doesNotMatch(response.hookSpecificOutput.additionalContext, /\bDESIGN-\d{4,}\b/);
    const source = requestSource(response);
    assert.deepEqual(fs.readFileSync(source), Buffer.from(prompt, 'utf8'));
    assert.equal(output(f.run(input)).hookSpecificOutput.additionalContext, response.hookSpecificOutput.additionalContext);

    const later = prompt + '추가 요구사항';
    const nextSource = requestSource(output(f.run({ ...input, turn_id: 'turn-b', prompt: later })));
    const otherSessionSource = requestSource(output(f.run({ ...input, session_id: `other-session-${index}` })));
    assert.equal(new Set([source, nextSource, otherSessionSource]).size, 3);
    assert.deepEqual(fs.readFileSync(nextSource), Buffer.from(later, 'utf8'));
    assert.deepEqual(fs.readFileSync(otherSessionSource), Buffer.from(prompt, 'utf8'));
    assert.deepEqual(fs.readFileSync(source), Buffer.from(prompt, 'utf8'));
  }
});

test('direct Codex design entries retain their request sources', (t) => {
  const f = fixture(t);
  for (const skill of ['design']) {
    for (const sigil of ['/', '$']) {
      const prompt = `${sigil}emeth-discipline:${skill}\r\n원문을 \\그대로 보존하세요.\n`;
      const input = { turn_id: `${skill}-${sigil === '/' ? 'slash' : 'mention'}`, prompt };
      const response = output(f.run(input));
      if (skill === 'design') assert.match(response.hookSpecificOutput.additionalContext, /\bDESIGN-0001\b/);
      const source = requestSource(response);
      assert.deepEqual(fs.readFileSync(source), Buffer.from(prompt, 'utf8'));
      assert.equal(requestSource(output(f.run(input))), source);
    }
  }
});

test('ordinary text and similar skill names do not number or capture a request', (t) => {
  const f = fixture(t);
  const prompts = [
    'get-it-done을 사용해 조사해 주세요.',
    '다음 작업은 $emeth-discipline:get-it-done으로 진행합니다.',
    '/emeth-discipline:get-it-done-later 조사해 주세요.',
    '/emeth-discipline:figure-it-out 조사해 주세요.',
    '/emeth-discipline:figure-it-out-lite 조사해 주세요.',
    '$emeth-discipline:design-review 검토해 주세요.',
    '/emeth-discipline:design-later 구현해 주세요.',
  ];
  for (const [index, prompt] of prompts.entries()) {
    assert.deepEqual(output(f.run({ turn_id: `ordinary-${index}`, prompt })), {});
  }
  assert.equal(fs.existsSync(path.join(f.env.PLUGIN_DATA, 'request-sources')), false);
});

test('startup, resume, compact and subagents keep their prompt and memory lifecycle boundaries', (t) => {
  const f = fixture(t); f.memory();
  output(f.run({ prompt: '$emeth-discipline focus' }));
  const start = output(f.run({ hook_event_name: 'SessionStart', source: 'startup' }));
  const context = start.hookSpecificOutput.additionalContext;
  const cli = JSON.stringify(path.join(f.plugin, 'skills', 'architecture-memory', 'scripts', 'memory.js').split(path.sep).join('/'));
  const project = JSON.stringify(f.root.split(path.sep).join('/'));
  assert.ok(context.startsWith(codexRules + '\n\n'));
  assert.ok(context.includes(`node ${cli} lookup --project-root ${project} --topic "<subject>"`));
  assert.match(context, /Use --history for past decisions or missing rationale/);
  assert.match(context, /architecture-memory\/references\/retrieval\.md/);
  assert.deepEqual(output(f.run({ hook_event_name: 'SessionStart', source: 'resume' })), {});
  const compact = output(f.run({ hook_event_name: 'SessionStart', source: 'compact' }));
  assert.equal(compact.hookSpecificOutput.additionalContext, start.hookSpecificOutput.additionalContext);
  const child = output(f.run({ hook_event_name: 'SubagentStart', agent_id: 'agent-a' }));
  assert.equal(child.hookSpecificOutput.additionalContext, start.hookSpecificOutput.additionalContext);
});

test('subagents receive caller-facing rules instead of user-facing presentation rules', t => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.plugin, 'skills/rules/codex.md'),
    'Shared rule\n<!-- main-only -->\nAsk the user\n<!-- /main-only -->\n<!-- subagent-only -->\nReport to the caller\n<!-- /subagent-only -->\n');
  const session = output(f.run({ hook_event_name: 'SessionStart', source: 'startup' })).hookSpecificOutput.additionalContext;
  const worker = output(f.run({ hook_event_name: 'SubagentStart', agent_id: 'agent-b' })).hookSpecificOutput.additionalContext;
  assert.match(session, /Shared rule\nAsk the user/);
  assert.match(worker, /Shared rule\nReport to the caller/);
  assert.doesNotMatch(session, /Report to the caller|<!--/);
  assert.doesNotMatch(worker, /Ask the user|<!--/);
});

test('Codex sessions and workers receive the rules for their GPT model generation', t => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.plugin, 'skills/rules/codex-gpt-6.3-astra.md'), 'Astra 6.3 fixture rules');
  fs.writeFileSync(path.join(f.plugin, 'skills/rules/codex-gpt-6.2.md'), 'GPT-6.2 fixture rules');
  const rules = event => output(f.run(event)).hookSpecificOutput.additionalContext;
  for (const model of ['gpt-6.2-astra', 'gpt-6.2-sol']) {
    assert.equal(rules({ hook_event_name: 'SessionStart', source: 'startup', model }), '# Shared fixture rules\nGPT-6.2 fixture rules');
    assert.equal(rules({ hook_event_name: 'SubagentStart', agent_id: 'worker', model }), '# Shared fixture rules\nGPT-6.2 fixture rules');
  }
  const model = 'gpt-6.3-astra';
  assert.equal(rules({ hook_event_name: 'SessionStart', source: 'startup', model }), '# Shared fixture rules\nAstra 6.3 fixture rules');
  assert.equal(rules({ hook_event_name: 'SubagentStart', agent_id: 'worker', model }), '# Shared fixture rules\nAstra 6.3 fixture rules');
  for (const model of ['gpt-6.3-sol', 'gpt-6.1-sol', 'gpt-6-astra', undefined]) {
    assert.equal(rules({ hook_event_name: 'SessionStart', source: 'startup', model }), codexRules);
  }
  const claudeEnv = { PLUGIN_ROOT: '', PLUGIN_DATA: '', CLAUDE_PLUGIN_ROOT: f.plugin, CLAUDE_PLUGIN_DATA: path.join(f.root, 'claude-data') };
  assert.equal(output(f.run({ hook_event_name: 'SessionStart', source: 'startup', model: 'gpt-6.2-sol' }, { env: claudeEnv }))
    .hookSpecificOutput.additionalContext, '# Shared fixture rules\nClaude fixture rules');
});

test('a mid-session switch to another Codex model generation replaces the injected rules', t => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.plugin, 'skills/rules/codex-gpt-6.3-astra.md'), 'Astra 6.3 fixture rules');
  fs.writeFileSync(path.join(f.plugin, 'skills/rules/codex-gpt-6.2.md'), 'GPT-6.2 fixture rules');
  const submit = (model, event = {}) => output(f.run({ prompt: 'Continue.', model, ...event })).hookSpecificOutput?.additionalContext;
  output(f.run({ hook_event_name: 'SessionStart', source: 'startup', model: 'gpt-6.1-sol' }));
  assert.equal(submit('gpt-6.1-sol'), undefined);
  const switched = submit('gpt-6.2-astra');
  assert.match(switched, /^The active model changed\. These Emeth rules replace/);
  assert.ok(switched.endsWith('# Shared fixture rules\nGPT-6.2 fixture rules'));
  assert.equal(submit('gpt-6.2-sol'), undefined);
  assert.ok(submit('gpt-6.3-astra').endsWith('# Shared fixture rules\nAstra 6.3 fixture rules'));
  assert.equal(submit('gpt-6.3-astra'), undefined);
  assert.equal(submit('gpt-6.1-sol', { agent_id: 'worker' }), undefined);
  assert.ok(submit('gpt-6-astra').endsWith(codexRules));
  assert.equal(submit('gpt-6.2-sol', { session_id: 'unrecorded' }), undefined);
  assert.ok(submit('gpt-6.3-astra', { session_id: 'unrecorded' }).endsWith('# Shared fixture rules\nAstra 6.3 fixture rules'));

  f.write('plugin/skills/rules/SKILL.md',
    '# Rules\n\n## Shared\n\nKeep this.\n\nApply the rules for the host running this conversation: fixture');
  f.write('plugin/skills/rules/codex.md', '## Style\n\nBe clear.\nUse tables.\n\n## Review\n\nCheck evidence.');
  f.write('plugin/skills/rules/codex-gpt-6.3-astra.md', '## Style\n\nBe clear.\n\n## Review\n\nCheck evidence.');
  f.write('plugin/skills/rules/codex-gpt-6.2.md', '## Style\n\nBe clear.\n\n## Review\n\nVerify the result.');
  const initial = output(f.run({ hook_event_name: 'SessionStart', source: 'compact', model: 'gpt-6.3-sol' }));
  assert.match(initial.hookSpecificOutput.additionalContext, /## Shared[\s\S]*Use tables/);
  const prefix = 'The active model changed. Emeth:\n';
  assert.equal(submit('gpt-6.3-astra'), prefix + '## Style\nDrop:\nUse tables.');
  assert.equal(submit('gpt-6.3-astra-fast'), undefined);
  assert.equal(submit('gpt-6.2-sol', { agent_id: 'worker' }), undefined);
  assert.equal(submit('gpt-6.2-sol'), prefix + '## Review\nReplace with:\nVerify the result.');
  assert.equal(submit('gpt-6.3-sol'), prefix + '## Style\nAdd:\nUse tables.\n\n## Review\nReplace with:\nCheck evidence.');

  // A one-line edit must not hide a reorder or quote rules changed on disk after injection.
  f.write('plugin/skills/rules/codex-gpt-6.3-astra.md', '## Style\n\nUse tables.\nBe clear.\nBe brief.\n\n## Review\n\nCheck evidence.');
  assert.equal(submit('gpt-6.3-astra'), prefix + '## Style\nReplace with:\nUse tables.\nBe clear.\nBe brief.');
  f.write('plugin/skills/rules/codex-gpt-6.3-astra.md', '## Style\n\nBe clear.\nUse tables.\nNever sent.\n\n## Review\n\nCheck evidence.');
  assert.equal(submit('gpt-6.3-sol'), prefix + '## Style\nReplace with:\nBe clear.\nUse tables.');

  // Dropping a section needs an explicit reset, not just the surviving sections.
  f.write('plugin/skills/rules/codex-gpt-6.3-astra.md', '## Style\n\nBe clear.');
  const reset = submit('gpt-6.3-astra');
  assert.match(reset, /^The active model changed\. These Emeth rules replace/);
  assert.ok(reset.endsWith('# Rules\n\n## Shared\n\nKeep this.\n\n## Style\n\nBe clear.'));
});

test('project opt-in reaches fresh Codex workers and Claude sessions', t => {
  const f = fixture(t);
  f.write('.emeth/work-records.json', '{"schema_version":1,"enabled":true}');
  const codex = output(f.run({hook_event_name:'SubagentStart',agent_id:'opted-in-worker'}));
  assert.match(codex.hookSpecificOutput.additionalContext, /automatic work records: enabled/);
  const claudeEnv = {PLUGIN_ROOT:'',PLUGIN_DATA:'',CLAUDE_PLUGIN_ROOT:f.plugin,CLAUDE_PLUGIN_DATA:path.join(f.root,'claude-data')};
  const claude = output(f.run({hook_event_name:'SessionStart',source:'startup'}, {env:claudeEnv}));
  assert.match(claude.hookSpecificOutput.additionalContext, /automatic work records: enabled/);
});

test('plugin root remains available without record rules', () => {
  const { composeEmethPrompt } = require('../plugins/emeth-discipline/lib/rules-prompt');
  const prompt = composeEmethPrompt({ pluginRoot, records: false });
  assert.ok(prompt.includes(`\`<plugin-root>\` = \`${pluginRoot}\``));
  assert.doesNotMatch(prompt, /## Work records/);
});

test('main-only rules dynamically inject public explicit-only skills without leaking into subagents', (t) => {
  const { composeEmethPrompt, listExplicitOnlySkills } = require('../plugins/emeth-discipline/lib/rules-prompt');
  const listed = listExplicitOnlySkills(pluginRoot);
  assert.deepEqual(listed.map(skill => skill.name), ['breakthrough', 'reflect', 'settings', 'setup', 'sharpen']);

  for (const options of [
    { host: 'codex', audience: 'main', records: false },
    { host: 'codex', model: 'gpt-6.2-sol', audience: 'main', records: false },
    { host: 'codex', model: 'gpt-6.3-astra', audience: 'main', records: false },
    { host: 'claude', audience: 'main', records: false },
    { host: 'antigravity', audience: 'main', records: false },
  ]) {
    const mainPrompt = composeEmethPrompt({ pluginRoot, ...options });
    assert.match(mainPrompt, /## Next-step skills/);
    assert.match(mainPrompt, /Run the following only on explicit request/);
    assert.doesNotMatch(mainPrompt, /Explicit request only:/);
    assert.doesNotMatch(mainPrompt, /\{\{explicit-only-skills\}\}/);
    for (const { name, description } of listed) {
      const summary = description.replace('Explicit request only: ', '');
      assert.ok(mainPrompt.includes(`- \`${name}\`: ${summary}`), `${options.host}:${name}`);
    }
    for (const excluded of ['rules', 'adaptive-reasoning', 'request', 'intent', 'get-it-done', 'design', 'explore', 'review', 'architecture-audit']) {
      assert.ok(!mainPrompt.includes(`- \`${excluded}\`:`), `${options.host}:excluded:${excluded}`);
    }
  }

  for (const options of [
    { host: 'codex', audience: 'subagent', records: false },
    { host: 'codex', audience: 'subagent', inherited: true, records: false },
    { host: 'codex', model: 'gpt-6.3-astra', audience: 'subagent', records: false },
    { host: 'claude', audience: 'subagent', records: false },
  ]) {
    const subPrompt = composeEmethPrompt({ pluginRoot, ...options });
    assert.doesNotMatch(subPrompt, /## Next-step skills|Run the following only on explicit request|\{\{explicit-only-skills\}\}/);
  }

  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'emeth-explicit-skills-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 10 }));
  fs.cpSync(pluginRoot, root, { recursive: true });
  fs.mkdirSync(path.join(root, 'skills', 'custom-explicit'), { recursive: true });
  fs.writeFileSync(
    path.join(root, 'skills', 'custom-explicit', 'SKILL.md'),
    '---\nname: custom-explicit\ndisable-model-invocation: true\ndescription: "Run a custom explicit workflow."\n---\n\n# Custom\n'
  );
  const dynamicPrompt = composeEmethPrompt({ pluginRoot: root, host: 'codex', audience: 'main', records: false });
  assert.ok(dynamicPrompt.includes('- `custom-explicit`: Run a custom explicit workflow.'));
});

test('record rules reach only projects with record roots or automatic records', t => {
  const f = fixture(t);
  fs.mkdirSync(path.join(f.root, '.git'));
  fs.writeFileSync(path.join(f.plugin, 'skills/rules/SKILL.md'),
    '# Shared fixture rules\n<!-- records-only -->\nRecord rules\n<!-- /records-only -->\nApply the rules for the host running this conversation: fixture');
  const withRecords = '# Shared fixture rules\nRecord rules\nCodex fixture rules';
  const rules = () => output(f.run({ hook_event_name: 'SessionStart', source: 'startup' })).hookSpecificOutput.additionalContext;
  const workerRules = () => output(f.run({ hook_event_name: 'SubagentStart', agent_id: 'worker' })).hookSpecificOutput.additionalContext;
  const setting = state => spawnSync(process.execPath, [path.join(f.plugin, 'skills/settings/scripts/settings.js'), 'work-records', state],
    { encoding: 'utf8', windowsHide: true, env: f.env });
  assert.equal(rules(), codexRules, 'No record entries leave the shared rules unchanged');
  assert.equal(setting('on').status, 0);
  assert.equal(rules(), withRecords, 'Enabled automatic records keep the record rules before any record exists');
  const enabledWorkerRules = workerRules();
  assert.ok(enabledWorkerRules.startsWith(withRecords + '\n\nProject automatic work records: enabled\n'));
  assert.equal(setting('off').status, 0);
  f.write('.emeth/architecture.md', '# Project architecture preferences\nPrefer explicit proposals before any implementation.\n');
  assert.equal(rules(), codexRules, 'An ordinary architecture file does not activate record rules');
  assert.equal(workerRules(), codexRules, 'A preferences-only file is not injected for a worker');
  assert.equal(setting('on').status, 0);
  assert.equal(rules(), withRecords, 'Preferences do not suppress enabled automatic records');
  assert.equal(workerRules(), enabledWorkerRules, 'Preferences do not affect the automatic record notice');
  assert.equal(setting('off').status, 0);
  assert.equal(rules(), codexRules, 'A preferences-only entry remains outside the record rules after disabling automatic records');
  assert.equal(workerRules(), codexRules, 'A preferences-only entry remains outside the worker record rules after disabling automatic records');
  f.write('.emeth/issues/PL-0001.json', '{}');
  assert.equal(rules(), withRecords);
  assert.equal(workerRules(), withRecords);
});

function claudeEnvironment(f) {
  return {
    PLUGIN_ROOT: '', PLUGIN_DATA: '',
    CLAUDE_PLUGIN_ROOT: f.plugin,
    CLAUDE_PLUGIN_DATA: path.join(f.root, 'claude-data'),
  };
}

test('host-specific Memory state stays separate for the same project and session', (t) => {
  const f = fixture(t); f.memory();
  const claudeEnv = claudeEnvironment(f);
  const codexEnv = { CLAUDE_PLUGIN_DATA: claudeEnv.CLAUDE_PLUGIN_DATA, CLAUDE_PLUGIN_ROOT: f.plugin };
  const codex = output(f.run({ prompt: '$emeth-discipline focus' }, { env: codexEnv }));
  assert.match(codex.hookSpecificOutput.additionalContext, /via its managed manifest/);
  const claude = output(f.run({ prompt: 'Continue.' }, { env: claudeEnv }));
  assert.match(claude.hookSpecificOutput.additionalContext, /via its managed manifest/);
  assert.deepEqual(output(f.run({ prompt: 'Continue.' }, { env: claudeEnv })), {});
  assert.deepEqual(output(f.run({ prompt: 'Continue.' }, { env: codexEnv })), {});
  for (const directory of [f.env.PLUGIN_DATA, claudeEnv.CLAUDE_PLUGIN_DATA]) {
    assert.equal(fs.readdirSync(path.join(directory, 'architecture-notices')).length, 1);
  }
  assert.equal(fs.existsSync(path.join(claudeEnv.CLAUDE_PLUGIN_DATA, 'rules-mode')), false);
});

test('Get It Done budget notices apply once to the coordinator and its independent test author', (t) => {
  const f = fixture(t);
  const codexHome = path.join(f.root, 'codex-home');
  const manifest = JSON.parse(fs.readFileSync(path.join(f.plugin, 'hooks/codex-hooks.json'), 'utf8'));
  const callback = manifest.hooks.PostToolUse.flatMap(group => group.hooks).find(hook => hook.command.includes('/hooks/lite-budget.js'));
  assert.ok(callback);

  function capture(sessionId, prompt) {
    return output(f.run({ session_id: sessionId, turn_id: 'root-turn', prompt }));
  }
  function usage(threadId, turnId, rootId, amount, agentPath) {
    const parent = agentPath ? { parent_thread_id: rootId, agent_path: agentPath } : {};
    const frames = [
      { type: 'session_meta', payload: { id: threadId, ...parent } },
      { type: 'token_usage_record', payload: {
        thread_id: threadId, session_id: rootId, turn_id: turnId, root_turn_id: 'root-turn',
        turn_token_usage: { output_tokens: amount }, thread_token_usage: { output_tokens: amount },
      } },
    ];
    const file = path.join('codex-home', 'sessions', '2026', '11', '22', `rollout-${threadId}.jsonl`);
    f.write(file, frames.map(frame => JSON.stringify(frame)).join('\n') + '\n');
    return output(spawnSync(process.execPath, [path.join(f.plugin, 'hooks/lite-budget.js')], {
      input: JSON.stringify({
        hook_event_name: 'PostToolUse', session_id: threadId, turn_id: turnId,
        transcript_path: path.join(f.root, file),
      }),
      encoding: 'utf8', windowsHide: true, env: { ...f.env, CODEX_HOME: codexHome },
    }));
  }

  capture('normal', '$emeth-discipline:design\n\nOriginal task.');
  assert.deepEqual(usage('normal', 'root-turn', 'normal', 9000), {});
  assert.deepEqual(usage('normal-test', 'test-turn', 'normal', 2000, '/root/lite_test_author'), {});

  const source = requestSource(capture('lite', '$emeth-discipline:get-it-done\n\nOriginal task.'));
  assert.deepEqual(usage('lite', 'root-turn', 'lite', 2999), {});
  const coordinator = usage('lite', 'root-turn', 'lite', 3000);
  assert.match(coordinator.hookSpecificOutput.additionalContext, /coordinator turn has generated 3000 tokens/);
  assert.deepEqual(usage('lite', 'root-turn', 'lite', 4000), {});
  assert.deepEqual(usage('judge', 'judge-turn', 'lite', 2000, '/root/judge'), {});
  assert.deepEqual(usage('test-author', 'test-turn', 'lite', 999, '/root/lite_test_author'), {});
  const author = usage('test-author', 'test-turn', 'lite', 1000, '/root/lite_test_author');
  assert.match(author.hookSpecificOutput.additionalContext, /test assignment has generated 1000 tokens/);
  assert.deepEqual(usage('test-author', 'followup', 'lite', 2000, '/root/lite_test_author'), {});
  assert.equal(fs.readFileSync(path.join(path.dirname(source), 'lite-budget-notice.json'), 'utf8'), '{"output_tokens":3000}');
  assert.equal(fs.readFileSync(path.join(path.dirname(source), 'lite-test-author-budget-test-author.json'), 'utf8'), '{"output_tokens":1000}');
});

test('Claude Code Get It Done keeps the request and applies budget notices to the coordinator and test author', (t) => {
  const f = fixture(t);
  const env = { ...claudeEnvironment(f), CLAUDE_CONFIG_DIR: path.join(f.root, 'claude-config') };
  const manifest = JSON.parse(fs.readFileSync(path.join(f.plugin, 'hooks/claude-hooks.json'), 'utf8'));
  assert.ok(manifest.hooks.PostToolUse.flatMap(group => group.hooks).some(hook => hook.args.at(-1).endsWith('/hooks/lite-budget.js')));

  const prompt = '/emeth-discipline:get-it-done 알림 설정을 개선해 줘\n';
  const source = requestSource(output(f.run({ session_id: 'lite', prompt_id: 'lite-prompt', prompt }, { env })));
  assert.deepEqual(fs.readFileSync(source), Buffer.from(prompt, 'utf8'));
  requestSource(output(f.run({ session_id: 'normal', prompt_id: 'normal-prompt', prompt: '/emeth-discipline:design 작업\n' }, { env })));

  const project = path.join('claude-config', 'projects', 'C--project');
  function transcript(file, turns) {
    const rows = turns.flatMap(([promptId, outputs]) => [
      { type: 'user', promptId, message: { role: 'user', content: 'Request.' } },
      // Claude Code repeats a message's usage on the row of each content block.
      ...outputs.flatMap((tokens, index) => Array(2).fill({ type: 'assistant', message: { id: `${promptId}-${index}`, usage: { output_tokens: tokens } } })),
    ]);
    f.write(path.join(project, file), rows.map(row => JSON.stringify(row)).join('\n') + '\n');
    return path.join(f.root, project, file);
  }
  function notice(event) {
    return output(spawnSync(process.execPath, [path.join(f.plugin, 'hooks/lite-budget.js')], {
      input: JSON.stringify({ hook_event_name: 'PostToolUse', ...event }), encoding: 'utf8', windowsHide: true, env: { ...f.env, ...env },
    }));
  }
  const coordinator = (sessionId, promptId, turns) => notice({ session_id: sessionId, prompt_id: promptId, transcript_path: transcript(sessionId + '.jsonl', turns) });
  function author(sessionId, description, turns) {
    transcript(path.join(sessionId, 'subagents', 'agent-author.jsonl'), turns);
    f.write(path.join(project, sessionId, 'subagents', 'agent-author.meta.json'), JSON.stringify({ agentType: 'general-purpose', description }));
    return notice({ session_id: sessionId, prompt_id: 'later-prompt', agent_id: 'author', agent_type: 'general-purpose', transcript_path: path.join(f.root, project, sessionId + '.jsonl') });
  }

  assert.deepEqual(coordinator('normal', 'normal-prompt', [['normal-prompt', [9000]]]), {});
  assert.deepEqual(coordinator('lite', 'lite-prompt', [['earlier', [5000]], ['lite-prompt', [1000, 1999]]]), {});
  const reached = coordinator('lite', 'lite-prompt', [['earlier', [5000]], ['lite-prompt', [1000, 2000]]]);
  assert.match(reached.hookSpecificOutput.additionalContext, /coordinator turn has generated 3000 tokens/);
  assert.deepEqual(coordinator('lite', 'lite-prompt', [['lite-prompt', [4000]]]), {});

  assert.deepEqual(author('normal', 'lite_test_author', [['normal-prompt', [2000]]]), {});
  assert.deepEqual(author('lite', 'Independent judge', [['lite-prompt', [2000]]]), {});
  assert.deepEqual(author('lite', 'lite_test_author', [['lite-prompt', [999]]]), {});
  const authorNotice = author('lite', 'lite_test_author', [['lite-prompt', [600]], ['later-prompt', [400]]]);
  assert.match(authorNotice.hookSpecificOutput.additionalContext, /test assignment has generated 1000 tokens/);
  assert.deepEqual(author('lite', 'lite_test_author', [['lite-prompt', [2000]]]), {});
  assert.equal(fs.readFileSync(path.join(path.dirname(source), 'lite-budget-notice.json'), 'utf8'), '{"output_tokens":3000}');
  assert.equal(fs.readFileSync(path.join(path.dirname(source), 'lite-test-author-budget-author.json'), 'utf8'), '{"output_tokens":1000}');
});

test('only verified Get It Done forks receive child-only rules at SubagentStart', (t) => {
  const f = fixture(t);
  const shared = 'Shared rule for every session.';
  const parentOnly = 'Send the report to the user.';
  const childOnly = 'Send the report to the assigning caller.';
  f.write('plugin/skills/rules/SKILL.md', '# Rules\nApply the rules for the host running this conversation: fixture');
  f.write('plugin/skills/rules/codex.md', [shared, '<!-- main-only -->', parentOnly, '<!-- /main-only -->',
    '<!-- subagent-only -->', childOnly, '<!-- /subagent-only -->'].join('\n'));
  const context = event => output(f.run(event, { env: { CODEX_HOME: path.join(f.root, 'codex-home') } }))
    .hookSpecificOutput.additionalContext;
  const parentRules = context({ hook_event_name: 'SessionStart', source: 'startup' });
  const fullChildRules = context({ hook_event_name: 'SubagentStart', agent_id: 'untracked' });
  context({ turn_id: 'lite-turn', prompt: '$emeth-discipline:get-it-done\n\nOriginal task.' });
  context({ turn_id: 'normal-turn', prompt: '$emeth-discipline:design\n\nAnother task.' });

  function rulesFor({ parent = 'session-a', turn = 'lite-turn', inherited = parentRules, childContext = true } = {}) {
    const agentId = 'worker';
    const childTurn = 'child-turn';
    const filename = 'codex-home/sessions/rollout-worker.jsonl';
    const frames = [
      { type: 'session_meta', payload: { id: agentId, parent_thread_id: 'session-a', forked_from_id: parent } },
      { type: 'response_item', payload: { type: 'message', role: 'developer', content: [{ type: 'input_text', text: inherited }] } },
      { type: 'turn_context', payload: { turn_id: turn } },
    ];
    if (childContext) frames.push({ type: 'turn_context', payload: { turn_id: childTurn } });
    f.write(filename, frames.map(frame => JSON.stringify(frame)).join('\n') + '\n');
    return context({ hook_event_name: 'SubagentStart', agent_id: agentId, turn_id: childTurn,
      transcript_path: path.join(f.root, filename) });
  }

  const delta = rulesFor();
  assert.match(delta, /inherited shared Emeth rules/i);
  assert.ok(delta.includes(childOnly));
  assert.ok(!delta.includes(shared) && !delta.includes(parentOnly));
  assert.equal(rulesFor({ parent: null }), fullChildRules, 'fresh session');
  assert.equal(rulesFor({ parent: 'other-session' }), fullChildRules, 'different fork source');
  assert.equal(rulesFor({ inherited: '# Rules\nOlder shared rules.' }), fullChildRules, 'rules mismatch');
  assert.equal(rulesFor({ turn: 'normal-turn' }), fullChildRules, 'the legacy workflow receives full rules');
  assert.equal(rulesFor({ childContext: false }), fullChildRules, 'incomplete inherited transcript');
});
