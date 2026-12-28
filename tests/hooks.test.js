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

test('host prompts deliver audience-specific blocks only to their intended audience', () => {
  const { composeEmethPrompt, rulesFile } = require('../plugins/emeth-discipline/lib/rules-prompt');
  assert.equal(rulesFile('antigravity', 'gpt-6.2-sol'), 'antigravity.md');
  for (const [host, model, file] of [
    ['antigravity', undefined, 'antigravity.md'],
    ['codex', undefined, 'codex.md'],
    ['codex', 'gpt-6.2-sol', 'codex-gpt-6.2.md'],
    ['codex', 'gpt-6.3-astra', 'codex-gpt-6.3-astra.md'],
    ['claude', undefined, 'claude-code.md'],
  ]) {
    const source = fs.readFileSync(path.join(pluginRoot, 'skills/rules', file), 'utf8');
    const primary = composeEmethPrompt({ host, model, audience: 'main', records: false });
    const delegated = composeEmethPrompt({ host, model, audience: 'subagent', records: false });
    const blocks = [...source.matchAll(/<!-- (main|subagent)-only -->([\s\S]*?)<!-- \/\1-only -->/g)];
    assert.ok(blocks.length, file);
    for (const [, audience, body] of blocks) {
      const main = audience === 'main';
      const expected = body.trim().replaceAll('references/', '<rules-refs>/');
      assert.ok((main ? primary : delegated).includes(expected), file);
      assert.ok(!(main ? delegated : primary).includes(expected), file);
    }
  }
});

function requestSource(response) {
  const context = response.hookSpecificOutput?.additionalContext || '';
  const source = context.split('\n').find(line => line.startsWith('Current request source: '))?.slice('Current request source: '.length);
  assert.ok(source, 'The workflow receives an original request path');
  assert.ok(path.isAbsolute(source));
  return source;
}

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

test('a mid-session switch to another Codex model generation replaces the injected rules', t => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.plugin, 'skills/rules/codex-gpt-6.3-astra.md'), 'Astra 6.3 fixture rules');
  fs.writeFileSync(path.join(f.plugin, 'skills/rules/codex-gpt-6.2.md'), 'GPT-6.2 fixture rules');
  const submit = (model, event = {}) => output(f.run({ prompt: 'Continue.', model, ...event })).hookSpecificOutput?.additionalContext;
  output(f.run({ hook_event_name: 'SessionStart', source: 'startup', model: 'gpt-6.1-sol' }));
  assert.equal(submit('gpt-6.1-sol'), undefined);
  const switched = submit('gpt-6.2-astra');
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
  assert.ok(reset.endsWith('# Rules\n\n## Shared\n\nKeep this.\n\n## Style\n\nBe clear.'));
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
    assert.doesNotMatch(subPrompt, /\{\{explicit-only-skills\}\}/);
    for (const { name } of listed) assert.ok(!subPrompt.includes('- `' + name + '`:'));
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

function claudeEnvironment(f) {
  return {
    PLUGIN_ROOT: '', PLUGIN_DATA: '',
    CLAUDE_PLUGIN_ROOT: f.plugin,
    CLAUDE_PLUGIN_DATA: path.join(f.root, 'claude-data'),
  };
}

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
  assert.match(coordinator.hookSpecificOutput.additionalContext, /3000/);
  assert.deepEqual(usage('lite', 'root-turn', 'lite', 4000), {});
  assert.deepEqual(usage('judge', 'judge-turn', 'lite', 2000, '/root/judge'), {});
  assert.deepEqual(usage('test-author', 'test-turn', 'lite', 999, '/root/lite_test_author'), {});
  const author = usage('test-author', 'test-turn', 'lite', 1000, '/root/lite_test_author');
  assert.match(author.hookSpecificOutput.additionalContext, /1000/);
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
  assert.match(reached.hookSpecificOutput.additionalContext, /3000/);
  assert.deepEqual(coordinator('lite', 'lite-prompt', [['lite-prompt', [4000]]]), {});

  assert.deepEqual(author('normal', 'lite_test_author', [['normal-prompt', [2000]]]), {});
  assert.deepEqual(author('lite', 'Independent judge', [['lite-prompt', [2000]]]), {});
  assert.deepEqual(author('lite', 'lite_test_author', [['lite-prompt', [999]]]), {});
  const authorNotice = author('lite', 'lite_test_author', [['lite-prompt', [600]], ['later-prompt', [400]]]);
  assert.match(authorNotice.hookSpecificOutput.additionalContext, /1000/);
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
  assert.ok(delta.includes(childOnly));
  assert.ok(!delta.includes(shared) && !delta.includes(parentOnly));
  assert.equal(rulesFor({ parent: null }), fullChildRules, 'fresh session');
  assert.equal(rulesFor({ parent: 'other-session' }), fullChildRules, 'different fork source');
  assert.equal(rulesFor({ inherited: '# Rules\nOlder shared rules.' }), fullChildRules, 'rules mismatch');
  assert.equal(rulesFor({ turn: 'normal-turn' }), fullChildRules, 'the legacy workflow receives full rules');
  assert.equal(rulesFor({ childContext: false }), fullChildRules, 'incomplete inherited transcript');
});
