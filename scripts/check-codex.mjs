#!/usr/bin/env node

// Exercise the installed CLI, plugin loader, hook trust, and model-request
// boundary against a local deterministic Responses fixture. No real model or
// credentials are used; all Codex configuration is isolated for this test.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, appendFileSync, existsSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, relative } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const packageRoot = join(repoRoot, 'plugins/emeth-discipline');
const root = mkdtempSync(join(tmpdir(), 'emeth-codex-integration-'));
const projectRoot = join(root, 'project');
mkdirSync(projectRoot);
mkdirSync(join(root, 'codex'));
// CODEX_HOME is the CLI's supported per-process configuration location.
const env = { ...process.env, CODEX_HOME: join(root, 'codex'),
  APPDATA: join(root, 'config'), XDG_CONFIG_HOME: join(root, 'config') };
for (const name of ['PLUGIN_ROOT', 'PLUGIN_DATA', 'CLAUDE_PLUGIN_ROOT', 'CLAUDE_PLUGIN_DATA']) delete env[name];
// Windows cannot spawn the npm `codex.cmd` shim without a shell, so run the
// shim's JavaScript launcher with this Node binary instead.
function defaultCli() {
  if (process.platform !== 'win32') return ['codex', []];
  const shim = spawnSync('where.exe', ['codex.cmd'], { encoding: 'utf8' }).stdout.split(/\r?\n/)[0];
  assert.ok(shim, 'codex.cmd is not on PATH; pass the Codex CLI path as an argument');
  return [process.execPath, [join(dirname(shim), 'node_modules/@openai/codex/bin/codex.js')]];
}
const probeEntries = process.argv.includes('--probe-workflow-entry');
const cliPath = process.argv.slice(2).find(argument => argument !== '--probe-workflow-entry');
const [cli, cliArgs] = cliPath ? [cliPath, []] : defaultCli();
const requests = [];
const notifications = [];
let child;
let rpc;
let control;
let stopped = false;

function command(args, json = true) {
  const result = spawnSync(cli, [...cliArgs, ...args], { env, cwd: projectRoot, encoding: 'utf8', timeout: 30_000 });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
  return json ? JSON.parse(result.stdout) : result.stdout.trim();
}

function connect() {
  child = spawn(cli, [...cliArgs, 'app-server', '--stdio'], { env, cwd: projectRoot, stdio: ['pipe', 'pipe', 'pipe'] });
  child.stderr.resume();
  let sequence = 0;
  const pending = new Map();
  const lines = createInterface({ input: child.stdout });
  lines.on('line', line => {
    const message = JSON.parse(line);
    if (pending.has(message.id)) {
      const waiter = pending.get(message.id);
      pending.delete(message.id);
      clearTimeout(waiter.timer);
      if (message.error) waiter.reject(new Error(JSON.stringify(message.error)));
      else waiter.resolve(message.result);
    } else if (message.method) notifications.push(message);
  });
  child.on('exit', () => {
    for (const waiter of pending.values()) {
      clearTimeout(waiter.timer);
      waiter.reject(new Error('Codex app-server exited before responding'));
    }
    pending.clear();
  });
  rpc = (method, params) => new Promise((resolveRpc, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`${method} timed out`)); }, 20_000);
    pending.set(id, { resolve: resolveRpc, reject, timer });
    child.stdin.write(`${JSON.stringify({ id, method, params })}\n`);
  });
}

async function disconnect() {
  if (!child || child.exitCode !== null) return;
  const closed = new Promise(resolveExit => child.once('exit', resolveExit));
  child.stdin.end();
  const timer = setTimeout(() => child.kill(), 3000);
  await closed;
  clearTimeout(timer);
}

async function initialize() {
  connect();
  await rpc('initialize', { clientInfo: { name: 'emeth-validation', version: '1.0' }, capabilities: { experimentalApi: true } });
  child.stdin.write(`${JSON.stringify({ method: 'initialized' })}\n`);
}

async function until(predicate, description) {
  const deadline = Date.now() + 20_000;
  while (!predicate()) {
    if (Date.now() >= deadline) throw new Error(`${description} timed out`);
    await new Promise(resolveWait => setTimeout(resolveWait, 20));
  }
}

const provider = createServer(async (request, response) => {
  try {
    assert.ok(request.url.endsWith('/responses'), request.url);
    assert.equal(request.method, 'POST');
    const parts = [];
    for await (const chunk of request) parts.push(chunk);
    requests.push(JSON.parse(Buffer.concat(parts).toString()));
    const id = `fixture-${requests.length}`;
    const events = [
      { type: 'response.created', response: { id } },
      { type: 'response.output_item.done', item: { type: 'message', role: 'assistant', id: `message-${id}`,
        content: [{ type: 'output_text', text: 'Emeth integration fixture completed.' }] } },
      { type: 'response.completed', response: { id, usage: { input_tokens: 0, input_tokens_details: null,
        output_tokens: 0, output_tokens_details: null, total_tokens: 0 } } },
    ];
    response.writeHead(200, { 'Content-Type': 'text/event-stream' });
    response.end(events.map(event => `data: ${JSON.stringify(event)}\n\n`).join(''));
  } catch (error) {
    response.writeHead(500);
    response.end(error.message);
  }
});

try {
  console.log(command(['--version'], false));
  command(['plugin', 'marketplace', 'add', repoRoot, '--json']);
  const installed = command(['plugin', 'add', 'emeth-discipline@emeth-discipline', '--json']);
  const installedRoot = installed.installedPath;
  assert.ok(relative(join(root, 'codex'), installedRoot) && !relative(join(root, 'codex'), installedRoot).startsWith('..'));
  const installedList = command(['plugin', 'list', '--json']).installed;
  assert.equal(installedList.length, 1);
  assert.equal(installedList[0].enabled, true);
  const version = JSON.parse(readFileSync(join(packageRoot, '.codex-plugin/plugin.json'))).version;
  assert.equal(installed.version, version);
  // Validate the exact owned installation before trusting its command hooks.
  for (const file of readdirSync(packageRoot, { recursive: true, withFileTypes: true })) {
    if (!file.isFile()) continue;
    const source = join(file.parentPath, file.name);
    assert.deepEqual(readFileSync(join(installedRoot, relative(packageRoot, source))), readFileSync(source));
  }
  const hookTrace = join(root, 'hook-inputs.jsonl');
  if (probeEntries) {
    // Observe the host's actual stdin in this disposable copy before trusting its hash.
    const hookFile = join(installedRoot, 'hooks/run.js');
    const original = readFileSync(hookFile, 'utf8');
    const marker = "  const input = raw.trim() ? JSON.parse(raw) : {};";
    assert.ok(original.includes(marker));
    writeFileSync(hookFile, original.replace(marker,
      marker + `\n  fs.appendFileSync(${JSON.stringify(hookTrace)}, JSON.stringify(input) + '\\n');`));
  }
  await initialize();
  const listed = (await rpc('skills/list', { cwds: [projectRoot], forceReload: true })).data[0];
  assert.deepEqual(listed.errors || [], []);
  const skills = listed.skills.filter(skill => skill.pluginId === installed.pluginId);
  assert.deepEqual(skills.map(skill => skill.name).sort(),
    ['skills', 'codex-skills'].flatMap(dir => readdirSync(join(packageRoot, dir))
      .filter(name => existsSync(join(packageRoot, dir, name, 'SKILL.md')))).map(name => `emeth-discipline:${name}`).sort());
  assert.ok(skills.every(skill => skill.enabled && skill.path.startsWith(installedRoot)));
  console.log(`Native Codex installation ${version}: ${skills.length} skills registered`);
  const entry = (await rpc('hooks/list', { cwds: [projectRoot] })).data[0];
  assert.deepEqual(entry.errors, []);
  const hooks = entry.hooks;
  // Every handler declared in the package's Codex hook file is registered. Windows reports the
  // declared PowerShell command as written; other platforms report the expanded command.
  const declared = JSON.parse(readFileSync(join(packageRoot, 'hooks/codex-hooks.json'), 'utf8')).hooks;
  const installedCommand = handler => process.platform === 'win32'
    ? handler.commandWindows : handler.command.replace('${PLUGIN_ROOT}', installedRoot);
  const expectedHooks = Object.entries(declared).flatMap(([event, groups]) => groups.flatMap(group => group.hooks.map(handler =>
    `${event[0].toLowerCase()}${event.slice(1)} ${installedCommand(handler)}`)));
  assert.deepEqual(hooks.map(hook => `${hook.eventName} ${hook.command}`).sort(), expectedHooks.sort());
  for (const hook of hooks) {
    assert.equal(hook.pluginId, installed.pluginId);
    assert.equal(hook.handlerType, 'command');
    assert.equal(hook.trustStatus, 'untrusted');
    // Codex 0.170 reports "<handler digest>/<shared digest>"; trust is keyed by the handler digest.
    assert.match(hook.currentHash, /^sha256:[a-f0-9]{64}(?:\/sha256:[a-f0-9]{64})*$/);
    // Persist normal digest-specific trust only in this disposable config.
    appendFileSync(join(root, 'codex/config.toml'),
      `\n[hooks.state.${JSON.stringify(hook.key)}]\ntrusted_hash = ${JSON.stringify(hook.currentHash.split('/')[0])}\n`);
  }
  await disconnect();
  await new Promise(resolveListen => provider.listen(0, '127.0.0.1', resolveListen));
  appendFileSync(join(root, 'codex/config.toml'), `\n[model_providers.emeth_fixture]\nname = "Emeth fixture"\nbase_url = "http://127.0.0.1:${provider.address().port}/v1"\nwire_api = "responses"\nrequires_openai_auth = false\n`);
  await initialize();
  assert.ok((await rpc('hooks/list', { cwds: [projectRoot] })).data[0].hooks.every(hook => hook.trustStatus === 'trusted'));
  const thread = await rpc('thread/start', { cwd: projectRoot, ephemeral: true, approvalPolicy: 'never',
    sandbox: 'workspace-write', modelProvider: 'emeth_fixture', model: 'gpt-6.1-sol' });
  const skill = skills.find(candidate => candidate.name === 'emeth-discipline:design');
  const turn = await rpc('turn/start', { threadId: thread.thread.id, input: [
    { type: 'text', text: '/emeth-discipline:design Validate the loaded instructions; do not write files.' },
    { type: 'skill', name: skill.name, path: skill.path },
  ] });
  await until(() => notifications.some(message => message.method === 'turn/completed' && message.params.turn.id === turn.turn.id), 'fixture turn');
  const completed = notifications.find(message => message.method === 'turn/completed' && message.params.turn.id === turn.turn.id);
  assert.equal(completed.params.turn.status, 'completed', JSON.stringify(completed.params.turn.error));
  assert.ok(notifications.some(message => message.method === 'item/completed'
    && message.params.item.type === 'agentMessage'
    && message.params.item.text === 'Emeth integration fixture completed.'),
  'the provider response is returned through the native Codex event stream');
  assert.equal(requests.length, 1);
  const sent = JSON.stringify(requests[0]);
  // Compare with the installed composer's output; codex.md alone carries audience markers the hook resolves.
  // The fixture project has no record roots, so the hook omits the record rules.
  const { composeEmethPrompt } = createRequire(import.meta.url)(join(installedRoot, 'lib/rules-prompt.js'));
  const sharedRules = composeEmethPrompt({ pluginRoot: installedRoot, host: 'codex', model: 'gpt-6.1-sol', records: false });
  assert.ok(sent.includes(JSON.stringify(sharedRules).slice(1, -1)), 'the complete shared baseline reaches Codex');
  assert.ok(sent.includes('Next design number: DESIGN-0001'));
  assert.ok(sent.includes('# Design'));
  const runs = notifications.filter(message => message.method === 'hook/completed').map(message => message.params.run);
  assert.ok(runs.length >= 2, 'Codex executes SessionStart and UserPromptSubmit');
  console.log('Native Codex turn: shared rules, document numbering, and selected skill reach the provider boundary');

  // A regular coding turn gets the reference from project instructions, not the hook.
  const reference = 'When changing code, read .emeth/architecture.md and apply the relevant constraints.';
  const preference = 'Keep the fixture export format independent of the storage backend.';
  mkdirSync(join(projectRoot, '.emeth'), { recursive: true });
  writeFileSync(join(projectRoot, '.emeth/architecture.md'), preference);
  writeFileSync(join(projectRoot, 'AGENTS.md'), reference);
  const coding = await rpc('thread/start', { cwd: projectRoot, ephemeral: true, approvalPolicy: 'never',
    sandbox: 'workspace-write', modelProvider: 'emeth_fixture', model: 'gpt-6.1-sol' });
  const change = await rpc('turn/start', { threadId: coding.thread.id, input: [{ type: 'text', text: 'Add a CSV export.' }] });
  await until(() => notifications.some(message => message.method === 'turn/completed' && message.params.turn.id === change.turn.id), 'coding turn');
  assert.equal(requests.length, 2);
  const codingInput = JSON.stringify(requests[1]);
  assert.ok(codingInput.includes(reference), 'Codex delivers the project reference to a fresh coding session');
  assert.ok(!codingInput.includes(preference), 'the project preference is not injected');
  assert.ok(codingInput.includes(JSON.stringify(sharedRules).slice(1, -1)), 'the same rules reach both sessions');
  console.log('Native Codex coding turn: project reference delivered separately from unchanged rules');

  if (probeEntries) {
    const workflow = skills.find(candidate => candidate.name === 'emeth-discipline:get-it-done');
    const workflowText = readFileSync(workflow.path, 'utf8').trim();
    const { parse } = createRequire(import.meta.url)('yaml');
    const defaultPrompt = parse(readFileSync(join(installedRoot, 'skills/get-it-done/agents/openai.yaml'), 'utf8')).interface.default_prompt;
    for (const text of ['/emeth-discipline:get-it-done Inspect only.', '$get-it-done Inspect only.', defaultPrompt]) {
      const probe = await rpc('thread/start', { cwd: projectRoot, ephemeral: true, approvalPolicy: 'never',
        sandbox: 'workspace-write', modelProvider: 'emeth_fixture', model: 'gpt-6.1-sol' });
      const before = requests.length;
      const started = await rpc('turn/start', { threadId: probe.thread.id, input: [
        { type: 'text', text }, { type: 'skill', name: workflow.name, path: workflow.path },
      ] });
      await until(() => notifications.some(message => message.method === 'turn/completed' && message.params.turn.id === started.turn.id), 'workflow entry probe');
      const finished = notifications.find(message => message.method === 'turn/completed' && message.params.turn.id === started.turn.id);
      assert.equal(finished.params.turn.status, 'completed', JSON.stringify(finished.params.turn.error));
      assert.equal(requests.length, before + 1);
      const delivered = JSON.stringify(requests[before]);
      assert.ok(workflowText && delivered.includes(JSON.stringify(workflowText).slice(1, -1)),
        'the complete installed workflow reaches the provider');
      const input = readFileSync(hookTrace, 'utf8').trim().split('\n').map(line => JSON.parse(line))
        .findLast(event => event.hook_event_name === 'UserPromptSubmit' && event.session_id === probe.thread.id);
      assert.ok(input, 'native hook input was observed');
      console.log(JSON.stringify({ case: 'workflow-entry', input: text, hookPrompt: input.prompt,
        skillDelivered: true, sourceCaptured: delivered.includes('Current request source:') }));
    }
  }
  control = createRequire(import.meta.url)(join(installedRoot, 'dashboard/control.js'));
  const directory = control.dashboardDirectory({ env });
  assert.equal((await control.inspectServer({ directory })).status, 'stopped');
  let openedUrl;
  const status = await control.openDashboard({ directory, browserLauncher(url) { openedUrl = url; } });
  assert.equal(status.action, 'opened');
  assert.equal(status.status, 'running');
  assert.equal(new URL(openedUrl).port, '43127');
  assert.equal(status.version, version);
  for (const route of ['/api/v1/health', '/', '/dashboard', '/architecture']) {
    const response = await fetch(`http://127.0.0.1:${status.port}${route}`);
    assert.equal(response.status, 200, route);
    assert.ok((await response.text()).length, route);
  }
  await control.stopServer({ directory });
  assert.equal((await control.inspectServer({ directory })).status, 'stopped');
  stopped = true;
  console.log('Native Codex SessionStart leaves dashboard stopped; explicit open and all three pages verified');
} finally {
  await disconnect();
  if (control && !stopped) await control.stopServer({ directory: control.dashboardDirectory({ env }) });
  if (provider.listening) await new Promise(resolveClose => provider.close(resolveClose));
  // A Windows handle still held by Codex must not hide the check's own result.
  try {
    rmSync(root, { recursive: true, force: true, maxRetries: 10 });
  } catch (error) {
    console.warn(`Temporary directory not removed: ${root} (${error.code})`);
  }
}
