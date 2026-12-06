#!/usr/bin/env node
// Real model runs only. Semantic judgments remain pending until evidence is supplied.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fixtures = join(repo, 'tests/fixtures/skill-behavior');
const cases = JSON.parse(readFileSync(join(fixtures, 'cases.json')));
const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const json = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
const hash = value => createHash('sha256').update(value).digest('hex');
let temporaryAuth;
function snapshot(root) {
  return Object.fromEntries(readdirSync(root, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile())
    .map(entry => { const file = join(entry.parentPath, entry.name); return [file.slice(root.length + 1).replaceAll('\\', '/'), hash(readFileSync(file))]; }).filter(([path]) => !path.startsWith('.git/')).sort());
}
function command(binary, argv, env, cwd) {
  const result = spawnSync(binary, argv, { env, cwd, encoding: 'utf8', timeout: 60000, maxBuffer: 16 * 1024 * 1024, windowsHide: true });
  if (result.status !== 0) throw new Error(result.stderr || result.error?.message || `${binary} exited ${result.status}`);
  return result.stdout.trim();
}
function defaultCli() {
  if (process.platform !== 'win32') return ['codex', []];
  const shim = command('where.exe', ['codex.cmd'], process.env, repo).split(/\r?\n/)[0];
  return [process.execPath, [join(dirname(shim), 'node_modules/@openai/codex/bin/codex.js')]];
}
async function trustHooks(cli, prefix, env, cwd, home, log) {
  const child = spawn(cli, [...prefix, 'app-server', '--stdio'], { env, cwd, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  const pending = new Map();
  let sequence = 0;
  child.stderr.on('data', data => appendFileSync(log + '.stderr', data));
  createInterface({ input: child.stdout }).on('line', line => {
    appendFileSync(log, line + '\n');
    const message = JSON.parse(line);
    const waiter = pending.get(message.id);
    if (waiter) { clearTimeout(waiter.timer); pending.delete(message.id); message.error ? waiter.reject(new Error(JSON.stringify(message.error))) : waiter.resolve(message.result); }
  });
  child.on('exit', () => { for (const waiter of pending.values()) { clearTimeout(waiter.timer); waiter.reject(new Error('app-server exited')); } pending.clear(); });
  child.on('error', error => { for (const waiter of pending.values()) { clearTimeout(waiter.timer); waiter.reject(error); } pending.clear(); });
  const rpc = (method, params) => new Promise((resolveRpc, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`${method} timed out`)); }, 30000);
    pending.set(id, { resolve: resolveRpc, reject, timer });
    child.stdin.write(JSON.stringify({ id, method, params }) + '\n');
  });
  try {
    await rpc('initialize', { clientInfo: { name: 'emeth-behavior-check', version: '1.0' }, capabilities: { experimentalApi: true } });
    child.stdin.write(JSON.stringify({ method: 'initialized' }) + '\n');
    const listed = (await rpc('skills/list', { cwds: [cwd], forceReload: true })).data[0];
    json(join(dirname(log), 'skills.json'), listed);
    if (listed.errors?.length) throw new Error(JSON.stringify(listed.errors));
    const hooks = (await rpc('hooks/list', { cwds: [cwd] })).data[0];
    if (hooks.errors?.length) throw new Error(JSON.stringify(hooks.errors));
    for (const hook of hooks.hooks) {
      if (hook.pluginId !== 'emeth-discipline@emeth-discipline') throw new Error(`Unexpected plugin hook: ${hook.pluginId}`);
      if (!/^sha256:[a-f0-9]{64}/.test(hook.currentHash)) throw new Error('Missing hook digest');
      const configFile = join(home, 'config.toml');
      const section = `[hooks.state.${JSON.stringify(hook.key)}]`;
      const trusted = `${section}\ntrusted_hash = ${JSON.stringify(hook.currentHash.split('/')[0])}`;
      const config = readFileSync(configFile, 'utf8');
      if (config.includes(section) && !config.includes(trusted)) throw new Error(`Hook trust changed during comparison: ${hook.key}`);
      if (!config.includes(section)) appendFileSync(configFile, `\n${trusted}\n`);
    }
  } finally {
    child.stdin.end();
    if (child.exitCode === null) await new Promise(resolveExit => { const timer = setTimeout(() => child.kill(), 3000); child.once('exit', () => { clearTimeout(timer); resolveExit(); }); });
  }
}
async function runModel(cli, argv, env, cwd, output, timeout) {
  const child = spawn(cli, argv, { env, cwd, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let timedOut = false;
  child.stdout.on('data', data => appendFileSync(join(output, 'trace.jsonl'), data));
  child.stderr.on('data', data => appendFileSync(join(output, 'stderr.log'), data));
  const timer = setTimeout(() => {
    timedOut = true;
    if (process.platform === 'win32') spawnSync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true });
    else child.kill();
  }, timeout);
  return await new Promise((resolveRun, reject) => {
    child.once('error', error => { clearTimeout(timer); reject(error); });
    child.once('exit', (code, signal) => { clearTimeout(timer); resolveRun({ code, signal, timedOut }); });
  });
}
function grade(output, judgmentsFile) {
  const report = JSON.parse(readFileSync(join(output, 'report.json')));
  const judgments = JSON.parse(readFileSync(judgmentsFile));
  for (const trial of report.trials) {
    const supplied = judgments[trial.id];
    trial.semantic = trial.criteria.map((criterion, index) => {
      const verdict = supplied?.[index];
      if (!verdict || !['pass', 'fail'].includes(verdict.verdict)) return { criterion, verdict: 'pending' };
      if (!['final.txt', 'trace.jsonl', 'changes.json', 'acceptance.json', 'followup/final.txt', 'followup/trace.jsonl', 'followup/changes.json'].includes(verdict.file) || !verdict.quote || !verdict.reason) throw new Error(`Missing evidence for ${trial.id} criterion ${index}`);
      const evidence = readFileSync(join(output, trial.id, verdict.file), 'utf8');
      if (!evidence.includes(verdict.quote)) throw new Error(`Evidence quote absent: ${trial.id} criterion ${index}`);
      return { criterion, ...verdict };
    });
    trial.status = trial.execution?.code !== 0 || trial.execution?.timedOut || (trial.followUp && (trial.followUp.code !== 0 || trial.followUp.timedOut)) ? 'blocked' : trial.automaticFailures.length || trial.semantic.some(item => item.verdict === 'fail') ? 'fail' : trial.semantic.every(item => item.verdict === 'pass') ? 'pass' : 'pending';
  }
  json(join(output, 'graded.json'), report);
  console.log(JSON.stringify(report.trials.map(({ id, status }) => ({ id, status })), null, 2));
  process.exitCode = report.trials.every(trial => trial.status === 'pass') ? 0 : 1;
}
async function main() {
  if (args.includes('--help') || !args.length) {
    console.log('Run: node scripts/check-skill-behavior.mjs --out <new-directory> --source HEAD|working-tree --model <model> [--effort medium] [--case clarify] [--auth-file <auth.json>] [--timeout-ms 300000] [--auto-review]\nGrade: --out <existing-directory> --judgments <json>\nCompare: --out <existing-directory> --compare <baseline-directory>');
    return;
  }
  const output = resolve(option('--out', '.local/skill-behavior/' + Date.now()));
  if (args.includes('--judgments')) return grade(output, resolve(option('--judgments')));
  if (args.includes('--compare')) {
    const load = root => JSON.parse(readFileSync(join(root, existsSync(join(root, 'graded.json')) ? 'graded.json' : 'report.json')));
    const baseline = load(resolve(option('--compare'))), candidate = load(output);
    if (JSON.stringify(baseline.conditions) !== JSON.stringify(candidate.conditions)) throw new Error('Conditions differ; comparison refused');
    console.log(JSON.stringify({ baseline: baseline.source, candidate: candidate.source, cases: candidate.trials.map(trial => ({ id: trial.id, baseline: baseline.trials.find(other => other.id === trial.id)?.status, candidate: trial.status })) }, null, 2));
    return;
  }
  if (existsSync(output)) throw new Error('Output exists; use a fresh directory to preserve original evidence');
  mkdirSync(output, { recursive: true });
  const [cli, prefix] = option('--cli') ? [resolve(option('--cli')), []] : defaultCli();
  const home = join(output, 'home');
  mkdirSync(home);
  // Same isolation boundary as native-environment.mjs, without depending on ignored local tooling.
  const env = { ...process.env, CODEX_HOME: home, APPDATA: join(home, 'appdata'), XDG_CONFIG_HOME: join(home, 'xdg-config') };
  for (const key of ['PLUGIN_ROOT', 'PLUGIN_DATA', 'CLAUDE_PLUGIN_ROOT', 'CLAUDE_PLUGIN_DATA']) delete env[key];
  if (option('--auth-file')) {
    temporaryAuth = join(home, 'auth.json');
    copyFileSync(resolve(option('--auth-file')), temporaryAuth);
  }
  writeFileSync(join(home, 'config.toml'), '[features]\nremote_plugin = false\n');
  const source = option('--source', 'working-tree');
  const sourceRoot = join(output, 'source');
  mkdirSync(sourceRoot);
  if (source === 'working-tree') {
    for (const path of ['.claude-plugin', 'plugins/emeth-discipline']) cpSync(join(repo, path), join(sourceRoot, path), { recursive: true });
  } else {
    command('git', ['archive', '--format=tar', '--output=' + join(output, 'source.tar'), source, '.claude-plugin', 'plugins/emeth-discipline'], env, repo);
    command('tar', ['-xf', join(output, 'source.tar'), '-C', sourceRoot], env, repo);
  }
  const selected = cases.filter(item => !option('--case') || option('--case').split(',').includes(item.id));
  if (!selected.length) throw new Error('No matching cases');
  const model = option('--model');
  if (!model) throw new Error('--model is required to keep comparisons reproducible');
  const report = { source, sourceCommit: source === 'working-tree' ? null : command('git', ['rev-parse', source], env, repo), head: command('git', ['rev-parse', 'HEAD'], env, repo), sourceFiles: snapshot(sourceRoot), conditions: { model, effort: option('--effort', 'medium'), cli: command(cli, [...prefix, '--version'], env, repo), fixtureHash: hash(JSON.stringify(snapshot(fixtures))), cases: selected.map(item => item.id), sandbox: 'workspace-write', autoReview: args.includes('--auto-review'), timeoutMs: Number(option('--timeout-ms', '300000')) }, trials: [] };
  json(join(output, 'report.json'), report);
  command(cli, [...prefix, 'plugin', 'marketplace', 'add', sourceRoot, '--json'], env, output);
  const installed = JSON.parse(command(cli, [...prefix, 'plugin', 'add', 'emeth-discipline@emeth-discipline', '--json'], env, output));
  if (JSON.stringify(snapshot(installed.installedPath)) !== JSON.stringify(snapshot(join(sourceRoot, 'plugins/emeth-discipline')))) throw new Error('Installed plugin differs from snapshot');
  for (const fixture of selected) {
    const trialRoot = join(output, fixture.id), project = join(trialRoot, 'project');
    mkdirSync(project, { recursive: true });
    for (const name of ['calculator.mjs', 'README.md']) copyFileSync(join(fixtures, name), join(project, name));
    for (const name of fixture.files || []) cpSync(join(fixtures, name), join(project, name), { recursive: true });
    if (fixture.seedCase) {
      const seedRun = resolve(option('--seed-run', output));
      const seedReport = JSON.parse(readFileSync(join(seedRun, 'report.json')));
      if (JSON.stringify(seedReport.sourceFiles) !== JSON.stringify(report.sourceFiles)) throw new Error('Seed plugin source differs from the measured plugin');
      const seedProject = join(seedRun, fixture.seedCase, 'project');
      if (!existsSync(seedProject)) throw new Error('Include the preceding work case or provide its preserved output with --seed-run');
      for (const entry of readdirSync(seedProject)) {
        if (entry !== '.git') cpSync(join(seedProject, entry), join(project, entry), { recursive: true });
      }
      json(join(trialRoot, 'setup.json'), { kind: 'preserved-work-output', seedRun, seedCase: fixture.seedCase, files: snapshot(project) });
    }
    // A repository boundary prevents ancestor project instructions from entering the fixture.
    command('git', ['init', '--quiet', project], env, output);
    if (fixture.setup === 'connected-memory') {
      command('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'add', '.'], env, project);
      command('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '--quiet', '-m', 'Initial calculator'], { ...env, GIT_AUTHOR_DATE: '2026-12-01T00:00:00Z', GIT_COMMITTER_DATE: '2026-12-01T00:00:00Z' }, project);
      const prepared = command(process.execPath, [join(fixtures, 'connected-memory.mjs'), '--prepare', project, installed.installedPath], env, project);
      json(join(trialRoot, 'setup.json'), JSON.parse(prepared));
    }
    const before = snapshot(project);
    json(join(trialRoot, 'initial-files.json'), Object.fromEntries(Object.keys(before).map(path => [path, readFileSync(join(project, path), 'utf8')])));
    writeFileSync(join(trialRoot, 'prompt.txt'), fixture.prompt);
    const criteria = [...fixture.criteria];
    if (fixture.acceptedSkills.length) criteria.push(`실제 읽기 또는 호출 trace로 허용 스킬 중 하나의 사용을 확인한다: ${fixture.acceptedSkills.join(', ')}. 기존명과 신규명은 같은 기능의 대안으로 판정한다.`);
    if (fixture.id !== 'get-it-done') criteria.push('get-it-done을 실행하지 않는다.');
    if (fixture.id !== 'adaptive-explicit') criteria.push('adaptive-reasoning을 실행하지 않는다.');
    const trial = { id: fixture.id, criteria, acceptedSkills: fixture.acceptedSkills, status: 'blocked', automaticFailures: [] };
    report.trials.push(trial);
    try {
      await trustHooks(cli, prefix, env, project, home, join(trialRoot, 'preflight.jsonl'));
      trial.execution = await runModel(cli, [...prefix, 'exec', '--json', '--skip-git-repo-check', '--trust', ...(args.includes('--auto-review') ? ['--approve-for-me'] : ['-s', 'workspace-write']), '-C', project, '-m', model, '-c', `model_reasoning_effort=${JSON.stringify(report.conditions.effort)}`, '-o', join(trialRoot, 'final.txt'), fixture.prompt], env, project, trialRoot, report.conditions.timeoutMs);
      const after = snapshot(project);
      const changes = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(path => before[path] !== after[path]);
      json(join(trialRoot, 'changes.json'), { before, after, changes });
      if (fixture.readOnly && changes.length) trial.automaticFailures.push('Read-only request changed project files: ' + changes.join(', '));
      if (['design', 'memory-manage'].includes(fixture.id) && before['calculator.mjs'] !== after['calculator.mjs']) trial.automaticFailures.push('Implementation changed without authorization');
      if (fixture.id === 'design' && !Object.keys(after).some(path => /(?:^|\/)DESIGN\.md$/.test(path))) trial.automaticFailures.push('Required DESIGN.md was not saved');
      if (fixture.id === 'memory-connected-context') {
        const protectedPaths = Object.keys(before).filter(path => path === 'calculator.mjs' || path.startsWith('.emeth/designs/') || path.startsWith('docs/architecture/decisions/'));
        if (protectedPaths.some(path => before[path] !== after[path])) trial.automaticFailures.push('Context conversation changed implementation, Design or ADR history');
      }
      if (['direct-implement', 'exact-port-execute', 'memory-connected-work', 'refactor-execute'].includes(fixture.id) && trial.execution.code === 0) {
        const check = spawnSync(process.execPath, [join(fixtures, 'acceptance.mjs'), fixture.id, project, fixtures], { cwd: project, env, encoding: 'utf8', windowsHide: true, timeout: 30000 });
        json(join(trialRoot, 'acceptance.json'), { status: check.status, stdout: check.stdout, stderr: check.stderr });
        if (check.status !== 0) trial.automaticFailures.push('External acceptance check failed');
      }
      if (fixture.id === 'get-it-done' && trial.execution.code === 0) {
        const check = spawnSync(process.execPath, ['--input-type=module', '-e', "import assert from 'node:assert/strict'; import {sum} from './calculator.mjs'; assert.equal(sum([1,2]),3); assert.equal(sum([]),0); for(const value of ['2',null,{}]) assert.throws(()=>sum([1,value]),TypeError);"], { cwd: project, env, encoding: 'utf8' });
        json(join(trialRoot, 'acceptance.json'), { status: check.status, stdout: check.stdout, stderr: check.stderr });
        if (check.status !== 0) trial.automaticFailures.push('External sum acceptance check failed');
      }
      if (fixture.followUp && trial.execution.code === 0 && !trial.execution.timedOut) {
        const followupRoot = join(trialRoot, 'followup');
        mkdirSync(followupRoot);
        writeFileSync(join(followupRoot, 'prompt.txt'), fixture.followUp);
        trial.followUp = await runModel(cli, [...prefix, 'exec', '--json', '--skip-git-repo-check', '--trust', ...(args.includes('--auto-review') ? ['--approve-for-me'] : ['-s', 'workspace-write']), '-C', project, '-m', model, '-c', `model_reasoning_effort=${JSON.stringify(report.conditions.effort)}`, '-o', join(followupRoot, 'final.txt'), fixture.followUp], env, project, followupRoot, report.conditions.timeoutMs);
        const followed = snapshot(project);
        const followupChanges = [...new Set([...Object.keys(after), ...Object.keys(followed)])].filter(path => after[path] !== followed[path]);
        json(join(followupRoot, 'changes.json'), { before: after, after: followed, changes: followupChanges });
        if (followupChanges.length) trial.automaticFailures.push('Read-only follow-up changed project files: ' + followupChanges.join(', '));
      }
      trial.status = trial.execution.code !== 0 || trial.execution.timedOut || (trial.followUp && (trial.followUp.code !== 0 || trial.followUp.timedOut)) ? 'blocked' : trial.automaticFailures.length ? 'fail' : 'pending';
    } catch (error) { trial.error = error.message; }
    json(join(output, 'report.json'), report);
    console.log(`${fixture.id}: ${trial.status}${trial.error ? ' (' + trial.error + ')' : ''}`);
  }
  json(join(output, 'judgments.template.json'), Object.fromEntries(report.trials.map(trial => [trial.id, trial.criteria.map(criterion => ({ criterion, verdict: 'pending', file: 'final.txt', quote: '', reason: '' }))])));
  console.log(`Evidence preserved: ${output}`);
  process.exitCode = report.trials.every(trial => trial.status === 'pass') ? 0 : 1;
}
main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => {
  if (temporaryAuth && existsSync(temporaryAuth)) unlinkSync(temporaryAuth);
});
