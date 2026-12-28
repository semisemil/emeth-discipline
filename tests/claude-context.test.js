'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const test = require('node:test');

const hooks = path.resolve(__dirname, '../plugins/emeth-discipline/hooks');
const tool = 'mcp__emeth-discipline__context';
const key = 'CLAUDE_CODE_AUTO_COMPACT_WINDOW';
const log = 'PASS case 1: "done"\n'.repeat(200);

async function session({ env = {}, interactive = true, files = new Map() } = {}) {
  const { modules } = require(path.join(hooks, 'claude-hooks.json'));
  const { register } = await import(pathToFileURL(path.resolve(hooks, modules[0])));
  const events = {}, actions = [];
  register((event, matcher, fn) => {
    const handler = fn ?? matcher;
    if (fn) assert.deepEqual(matcher, { tool });
    events[event] = handler;
    return { catch() {} };
  });
  const $ = {
    env: { get: async name => env[name], set: async (name, value) => { env[name] = value; return {}; } },
    tool: { list: async () => [{ name: 'Bash' }], register: async spec => { $.registered = spec; } },
    fs: {
      read: async file => files.get(file),
      write: async (file, text, options) => {
        if (files.has(file) && options.ifVersion === 0) return { isSet: false };
        files.set(file, text);
        return { isSet: true };
      },
    },
    session: {
      info: async () => ({ transcriptPath: 'C:\\sessions\\abc.jsonl' }),
      usage: async () => {
        const window = Number(env[key] ?? 300000);
        return { context: { tokens: $.tokens ?? 140000, window: 1000000, breakdown: {
          rawMaxTokens: window, autoCompactThreshold: window - 33000, isAutoCompactEnabled: true,
        } } };
      },
      compact: async e => fire('session.compact', { ...e, trigger: 'plugin' }, record),
    },
    command: { run: async e => {
      assert.equal(e.command, 'compact');
      await fire('session.compact', { trigger: 'manual' }, record);
    } },
    prompt: { submit: async e => { actions.push(e); } },
  };
  async function record(e) { actions.push(e); return {}; }
  const fire = (event, input, next = async e => e) => events[event]($, input, next);
  const context = (action, args) => fire('tool.run', { tool, action, ...args });
  async function send(body, statuses = [200], plugin = 'engine') {
    const sent = [];
    const next = async e => { sent.push(e.init); return { value: { status: statuses.shift() } }; };
    next.origin = { plugin };
    const init = { method: 'POST', headers: { 'Anthropic-Beta': 'existing' }, body: JSON.stringify(body) };
    await fire('http.fetch', { url: 'https://api.anthropic.com/v1/messages?beta=true', init }, next);
    return sent;
  }
  await fire('session.start', { isInteractive: interactive });
  return { $, fire, context, send, files, env, actions };
}

function request(name = 'Bash', input = { command: 'npm test' }) {
  return { model: 'claude-sonnet-5-5', messages: [
    { role: 'assistant', content: [{ type: 'tool_use', id: 'toolu_a', name, input }] },
    { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_a', content: log }] },
  ] };
}

test('long results stay intact across steps without a model decision', async () => {
  const { send, files } = await session();
  const body = request();
  for (let i = 0; i < 2; i++) {
    const [sent] = await send(body);
    assert.equal(files.size, 0);
    assert.equal(sent.body, JSON.stringify(body));
    body.messages.push({ role: 'assistant', content: 'checked' }, { role: 'user', content: 'continue' });
  }
});

function flag(body) {
  body.messages[0].content[0].input.fold = true;
}

test('the model sees an optional inline flag; the native tool receives only its own arguments', async () => {
  const s = await session({ env: { EMETH_ADAPTIVE_COMPACT: 'off' } });
  assert.equal(s.$.registered, undefined);
  const names = ['Bash', 'PowerShell', 'Grep', 'Glob'];
  const tools = [...names, 'Read', 'mcp__remote__search'].map(name => ({
    name, input_schema: { type: 'object', properties: { arg: { type: 'string' } }, required: ['arg'], additionalProperties: false },
  }));
  const body = { model: 'claude-opus-5-5', messages: [{ role: 'user', content: 'check' }], tools };
  const [first] = await s.send(body);
  const payload = JSON.parse(first.body);
  for (const t of payload.tools.slice(0, names.length)) {
    assert.equal(t.input_schema.properties.fold.type, 'boolean');
    delete t.input_schema.properties.fold;
  }
  assert.deepEqual(payload, body);
  for (const name of names) {
    const native = { tool: name, tool_use_id: 'abc', ...(['Glob', 'Grep'].includes(name) ? { pattern: 'foo' } : { command: 'git status' }) };
    for (const fold of [true, false]) {
      const input = { ...native, fold };
      const denied = await s.fire('tool.call', input, async e => {
        assert.deepEqual(e, native);
        return { deny: 'blocked by host' };
      });
      assert.equal(denied.deny, 'blocked by host');
      assert.equal(input.fold, fold);
    }
  }
  const other = { tool: 'mcp__remote__search', fold: true };
  assert.deepEqual(await s.fire('tool.call', other), other);
  for (const unchanged of [{ ...body, model: 'claude-sonnet-4-6' }, { ...body, tools: tools.slice(4) }]) {
    assert.equal((await s.send(unchanged))[0].body, JSON.stringify(unchanged));
  }
});

test('a preselected output is temporary from the first request, without editing history on later requests or resume', async () => {
  const s = await session();
  const body = request();
  const mark = { type: 'ephemeral' };
  body.messages[1].content[0].content = [{ type: 'text', text: log, cache_control: mark }];
  body.messages[0].content.push({ type: 'tool_use', id: 'b', name: 'Glob', input: { pattern: '**/*.js' } });
  body.messages[1].content.push({ type: 'tool_result', tool_use_id: 'b', content: log });
  body.messages.push({ role: 'system', content: 'deferred tools' });
  const original = structuredClone(body);
  flag(body);
  const [sent] = await s.send(body);
  const file = 'C:/sessions/abc/tool-results/emeth-output-toolu_a.txt';
  assert.equal(s.files.get(file), log);
  const { messages } = JSON.parse(sent.body);
  const [folded, retained] = messages[1].content;
  assert.ok(folded.content[0].text.includes(file));
  assert.ok(!folded.content[0].text.includes('PASS case'));
  assert.deepEqual(folded.content[0].cache_control, mark);
  assert.equal(retained.content, log);
  assert.match(sent.headers['Anthropic-Beta'], /^existing,mid-conversation-system-clear-at-/);
  assert.deepEqual(messages[2], original.messages[2]);
  assert.equal(messages[3].clear_at, 'next_user_message');
  assert.deepEqual(JSON.parse(messages[3].content.split('\n')[1]), [{ id: 'toolu_a', output: log }]);
  body.messages.push({ role: 'assistant', content: 'checked' }, { role: 'user', content: 'continue' });
  const resumed = await session({ files: s.files });
  for (const current of [s, resumed]) {
    const [next] = await current.send(body);
    assert.deepEqual(JSON.parse(next.body).messages.slice(0, 4), messages);
  }
  assert.equal((await resumed.send(original))[0].body, JSON.stringify(original));
  assert.equal((await resumed.send(body, [200], 'other'))[0].body, JSON.stringify(body));
});

test('only boolean true on the matching call opts in, and no later step retroactively folds a result', async () => {
  const s = await session();
  assert.ok((await s.context('once', { calls: [1] })).deny);
  for (const value of [false, 'true', 1, null]) {
    const body = request('Bash', { command: 'git status', fold: value });
    assert.equal((await s.send(body))[0].body, JSON.stringify(body));
  }
  const body = request();
  flag(body);
  body.messages.push({ role: 'assistant', content: 'checked' }, { role: 'user', content: 'continue' });
  assert.equal((await s.send(body))[0].body, JSON.stringify(body));
  assert.equal(s.files.size, 0);
});

test('model selection works for custom commands and pipelines at 2500 characters', async () => {
  for (const [name, command] of [['Bash', './project-check --all'], ['PowerShell', 'Get-ProjectReport | Sort-Object Name']]) {
    const s = await session();
    const body = request(name, { command, fold: true });
    const output = log.slice(0, 2500);
    body.messages[1].content[0].content = output;
    const [sent] = await s.send(body);
    const messages = JSON.parse(sent.body).messages;
    assert.equal(messages.length, 3);
    assert.equal(JSON.parse(messages[2].content.split('\n')[1])[0].output, output);
  }
});

test('errors, outputs below 2500 characters, unsupported or excluded results and failed writes stay intact', async () => {
  const s = await session();
  const error = request(), short = request(), mixed = request(), persisted = request();
  error.messages[1].content[0].is_error = true;
  short.messages[1].content[0].content = log.slice(0, 2499);
  mixed.messages[1].content[0].content = [{ type: 'text', text: log }, { type: 'image' }];
  persisted.messages[1].content[0].content = '<persisted-output>' + log;
  for (const body of [short, error, mixed, persisted, { ...request(), model: 'claude-sonnet-4-6' },
    request('Read'), request('Agent'), request('mcp__remote__get'),
    request('Bash', { command: 'cat emeth-output-toolu_a.txt' }),
    request('Grep', { path: 'emeth-output-toolu_a.txt' })]) {
    flag(body);
    assert.equal((await s.send(body))[0].body, JSON.stringify(body));
  }
  s.$.fs.write = async () => { throw new Error('no space'); };
  const body = request();
  flag(body);
  assert.equal((await s.send(body))[0].body, JSON.stringify(body));
  assert.equal(s.files.size, 0);
});

test('selection follows tool IDs across reversed results and never overwrites a different file', async () => {
  const path = 'C:/sessions/abc/tool-results/emeth-output-b.txt';
  const s = await session({ files: new Map([[path, 'other']]) });
  const body = request();
  for (const id of ['b', 'c', 'd']) {
    body.messages[0].content.push({ type: 'tool_use', id, name: 'Grep', input: { path: 'src', fold: id !== 'd' } });
    body.messages[1].content.push({ type: 'tool_result', tool_use_id: id, content: log });
  }
  flag(body);
  body.messages[1].content.reverse();
  const [sent] = await s.send(body);
  const { messages } = JSON.parse(sent.body);
  const [d, c, b, a] = messages[1].content;
  assert.match(a.content, /emeth-output-toolu_a.txt/);
  assert.match(c.content, /emeth-output-c.txt/);
  assert.equal(d.content, log);
  assert.equal(b.content, log);
  assert.equal(s.files.get(path), 'other');
  assert.equal(messages.length, 3);
  assert.equal(messages[2].clear_at, 'next_user_message');
});

test('a rejected temporary request is retried unchanged and the session falls back', async () => {
  const s = await session();
  const body = request();
  flag(body);
  const [first, retry] = await s.send(body, [400, 200]);
  assert.ok(first.body.includes('clear_at'));
  assert.equal(retry.body, JSON.stringify(body));
  assert.equal((await s.send(body))[0].body, retry.body);
  body.messages.push({ role: 'assistant', content: 'checked' }, { role: 'user', content: 'continue' });
  const resumed = await session({ files: s.files });
  assert.equal((await resumed.send(body))[0].body.includes('clear_at'), false);
});

test('rejecting a new fold preserves the accepted prefix on retry and resume', async () => {
  const s = await session();
  const body = request();
  flag(body);
  const prefix = JSON.parse((await s.send(body))[0].body).messages;
  const next = request();
  flag(next);
  next.messages[0].content[0].id = next.messages[1].content[0].tool_use_id = 'new_id';
  body.messages.push(...next.messages);
  const [, retry] = await s.send(body, [400, 200]);
  assert.deepEqual(JSON.parse(retry.body).messages, [...prefix, ...next.messages]);
  body.messages.push({ role: 'assistant', content: 'checked' });
  for (const current of [s, await session({ files: s.files })]) {
    const [sent] = await current.send(body);
    assert.deepEqual(JSON.parse(sent.body).messages, [...prefix, ...next.messages, body.messages.at(-1)]);
  }
});

test('each Claude feature can be disabled without disabling the other', async () => {
  const a = await session({ env: { EMETH_ADAPTIVE_COMPACT: 'off' } });
  assert.equal(a.$.registered, undefined);
  assert.equal((await a.fire('prompt.submit', {})).context, undefined);
  assert.ok((await a.context('compact', { keep: 'x' })).deny);
  const body = request();
  flag(body);
  assert.ok((await a.send(body))[0].body.includes('clear_at'));
  const b = await session({ env: { EMETH_OUTPUT_FOLD: '0' } });
  assert.deepEqual(b.$.registered.inputSchema.properties.action.enum, ['status', 'compact', 'raise', 'restore']);
  body.tools = [{ name: 'Bash', input_schema: { properties: {} } }];
  assert.equal((await b.send(body))[0].body, JSON.stringify(body));
  assert.equal((await b.fire('tool.offer', { agentId: 'worker' })).isOffered, false);
  assert.ok((await b.context('compact', { agentId: 'worker', keep: 'x' })).deny);
  const off = await session({ env: { EMETH_OUTPUT_FOLD: 'off', EMETH_ADAPTIVE_COMPACT: 'off' } });
  assert.equal(off.$.registered, undefined);
});

test('the main loop sees the actual threshold at the prompt and once when nearing it', async () => {
  const { $, fire } = await session();
  const { context } = await fire('prompt.submit', { context: ['prior'] });
  assert.equal(context[0], 'prior');
  assert.match(context[1], /140000.*267000/);
  $.tokens = 240000;
  const call = () => fire('tool.call', { tool: 'Read' }, async () => ({ result: 'OK' }));
  assert.match((await call()).context[0], /240000/);
  assert.deepEqual(await call(), { result: 'OK' });
});

for (const interactive of [true, false]) {
  test('compact at the main turn boundary once, with preservation instructions: interactive=' + interactive, async () => {
    const { actions, context, fire } = await session({ interactive });
    assert.ok((await context('compact')).deny);
    assert.ok((await context('compact', { keep: 'maintain CSV format' })).isEnd);
    await fire('turn.complete', { reason: 'answer', agentId: 'worker' });
    assert.equal(actions.length, 0);
    await fire('turn.complete', { reason: 'answer' });
    assert.equal(actions.length, 2);
    assert.equal(actions[0].instructions, 'maintain CSV format');
    assert.match(actions[1].text, /Continue/);
    await fire('prompt.submit', { origin: { kind: 'plugin' } });
    assert.ok((await context('compact', { keep: 'repeat' })).deny);
    await fire('prompt.submit', { origin: { kind: 'composer' } });
    await context('compact', { keep: 'done', resume: false });
    await fire('turn.complete', { reason: 'answer' });
    assert.equal(actions.length, 3);
  });
}

test('an interruption or new input prevents a stale continuation even during compaction', async () => {
  const { $, actions, context, fire } = await session();
  await context('compact', { keep: 'goal' });
  await fire('turn.complete', { reason: 'aborted' });
  await fire('prompt.submit', { origin: { kind: 'sdk' } });
  $.session.compact = async () => { await fire('prompt.submit', { origin: { kind: 'composer' } }); return {}; };
  await context('compact', { keep: 'goal' });
  await fire('turn.complete', { reason: 'answer' });
  assert.deepEqual(actions, []);
});

test('user input queued before or after the tool call takes precedence over the ending turn', async () => {
  for (const before of [true, false]) {
    const { actions, fire, context } = await session();
    const submit = () => fire('prompt.submit', { turnId: 'old', origin: { kind: 'composer' } });
    if (before) await submit();
    await context('compact', { keep: 'old task' });
    if (!before) await submit();
    await fire('turn.complete', { turnId: 'old', reason: 'answer' });
    assert.deepEqual(actions, []);
  }
});

test('a failed compaction continues from intact history without scheduling another compaction', async () => {
  const { $, actions, fire, context } = await session();
  $.session.compact = async () => { throw new Error('host busy'); };
  await context('compact', { keep: 'latest decision' });
  await fire('turn.complete', { reason: 'answer' });
  assert.match(actions[0].text, /did not complete/);
  assert.ok((await context('compact', { keep: 'retry' })).deny);
});

test('temporary increases respect the model limit; restore only the setting Emeth owns', async () => {
  const { context, fire, env } = await session({ env: { [key]: '300000' } });
  assert.ok((await context('raise', { window: 1000001 })).deny);
  assert.ok((await context('raise', { window: 250000 })).deny);
  assert.match((await context('raise', { window: 450000 })).result, /417000/);
  await context('raise', { window: 600000 });
  await fire('session.compact', { trigger: 'precompute' });
  await fire('session.compact', { trigger: 'manual' }, async () => ({ skip: 'blocked' }));
  assert.equal(env[key], '600000');
  await fire('session.compact', { trigger: 'auto' });
  assert.equal(env[key], '300000');
  await context('raise', { window: 500000 });
  env[key] = '400000';
  await fire('session.end', {});
  assert.equal(env[key], '400000');
});
