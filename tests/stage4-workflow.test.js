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
const skill = read('skills/get-it-done/SKILL.md');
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

test('request preserves direct execution and independent intent; only coordination needs get-it-done', () => {
  const request = read('skills/request/SKILL.md');
  const intent = read('skills/intent/SKILL.md');
  assert.match(request, /^description: .*general work requests.*clear requests/m);
  assert.match(request, /1\. <work>: <done condition> \/ pending/);
  assert.match(request, /work directly.*get-it-done\/SKILL\.md.*only.*coordination/i);
  assert.doesNotMatch(request, /guide\.js|playbooks\/|for implementation, read .*get-it-done/i);
  assert.doesNotMatch(request, /intent\/SKILL\.md|implementation\/workflow\.md/);
  assert.match(intent, /^description: .*abstract goals.*decided/m);
  assert.doesNotMatch(intent, /request\/SKILL\.md/);
  assert.match(skill, /reuse.*brief and checklist/i);
  assert.match(skill, /before dependent edits.*complete result.*background output/i);
  assert.match(skill, /inspect.*first.*route.*only/i);
  for (const host of ['codex', 'claude', 'antigravity']) {
    const rules = composeEmethPrompt({ host, records: false });
    for (const body of [request, intent]) {
      const description = body.match(/^description: "(.+)"$/m)[1];
      assert.equal(occurrences(rules, description), Number(host === 'codex'));
      assert.ok(!composeEmethPrompt({ host, audience: 'subagent' }).includes(description));
    }
    assert.match(rules, /injected skill bod(?:y|ies).*already read/i);
    assert.doesNotMatch(rules, /clarify-request|`(?:request|intent|get-it-done)`|implementation\/workflow\.md|playbooks\/|guide\.js/);
  }
  assert.match(workflow, /read.*matching playbook.*unless.*supplied/i);
  assert.match(skill, /route.*supplies.*workflow\.md.*once/i);
  assert.doesNotMatch(skill, /\]\([^)]*implementation\/workflow\.md\)/i);
  assert.match(skill, /only missing procedures/i);
});

test('approval and preparation lead directly to authorized work, not a partial final answer', () => {
  assert.doesNotMatch(skill, /run .*up to .*permission boundary/i);
  assert.match(skill, /pause only.*blocked.*resume.*clears/i);
  for (const source of [workflow, output(guide, ['route', 'feature', '--coupled'])]) {
    assert.match(source, /^After approval or preparation, continue .*authorized implementation, verification and delivery\./im);
    assert.match(source, /investigation.*explanation.*findings/i);
    assert.match(source, /user-selected procedures.*checkpoints.*mandatory checks/i);
  }
});

test('completion requires actual requested commits and artifacts plus closure of review findings', () => {
  for (const source of [workflow, output(guide, ['route', 'feature'])]) {
    assert.match(source, /^Before claiming completion, resolve .*review findings and verify every requested deliverable, including commits and artifacts\./im);
    assertVerification(source);
  }
});

test('direct and coordinated changes defer both reviews until the integrated result has been checked', () => {
  for (const source of [read('skills/request/SKILL.md'), skill]) {
    const [before, stage] = source.split('## Final code review');
    assert.doesNotMatch(before, /(?:review|architecture-audit)\/SKILL\.md|code-audit\.md/);
    assert.doesNotMatch(source, /implementation\/review\.md|after any code change/i);
    assert.match(stage, /integrated.*checks.*results.*before.*load/i);
    assert.match(stage, /review\/SKILL\.md.*code-audit\.md.*architecture-audit\/SKILL\.md/i);
    assert.match(stage, /same.*parallel/i);
    assert.match(stage, /repair.*recheck.*both/i);
  }
  const review = read('skills/review/SKILL.md');
  assert.match(review, /regressions.*slop.*code-audit\.md/i);
  assert.match(review, /fix.*in scope.*recheck.*verification/i);
  assert.doesNotMatch(review, /get-it-done\/SKILL\.md/);
  assert.match(review, /review-only requests.*without changing project files/i);
  assert.match(read('skills/request/SKILL.md'), /before merging paths.*refactor-proof\/workflow\.md#before/i);
  assert.match(review, /original and saved versions.*each caller.*failure/i);
  const proof = read('references/refactor-proof/workflow.md');
  assert.match(proof, /each caller.*failure becoming a success.*behavior change/i);
  assert.match(proof, /same assertions.*repair.*before claiming equivalence/i);
  const audit = read('skills/architecture-audit/SKILL.md');
  assert.match(audit, /implementation.*affected paths.*do not propose project settings/i);
  assert.match(audit, /standalone audits.*save only on request/i);
  assert.match(audit, /multiple effects.*retry.*blocking finding/i);
  assert.match(review, /violate a required outcome blocks completion/i);
  for (const source of [workflow, output(guide, ['route', '--defer-roles', 'feature'])]) {
    assert.match(source, /after.*checks.*review.*architecture-audit.*judge/i);
    for (const file of ['skills/review/SKILL.md', 'skills/review/references/quality/references/code-audit.md', 'skills/architecture-audit/SKILL.md']) {
      assert.ok(!source.includes(read(file)), 'implementation guidance must not preload ' + file);
    }
  }
});

test('the judge waits without file access, then loads expectations before inspecting the fixed target', () => {
  for (const source of [roles, output(guide, ['route', 'feature'])]) {
    const wait = source.match(/wait immediately .*ready notice.*without reading files/i);
    const first = source.match(/only after .*ready notice.*first run .*role judge --tests.*alone/i);
    const inspect = source.match(/then inspect the fixed target/i);
    assert.ok(wait && first && inspect && wait.index < first.index && first.index < inspect.index);
    assert.match(source, /start fresh when ready/i);
    assert.match(source, /ready notice.*existing test paths/i);
    assert.match(source, /no (?:suitable )?files.*role judge.*equivalent evidence/i);
    assert.match(source, /role judge --tests.*pre-change consumer guarantees.*before.*implementation or results/i);
    assert.doesNotMatch(source, /first action .*in the assignment/i);
    assert.match(source, /send material disputes to the judge as open questions with cases and sources even after fixes/i);
    assertHandoff(source);
  }
});

test('review and verification reuse working commands and environment without sharing a diagnosis', () => {
  for (const source of [roles, output(guide, ['route', 'feature'])]) {
    assert.match(source, /test paths.*working verification command.*directory.*environment.*not .*diagnosis/i);
    assert.match(source, /ready notice.*proven edit methods.*if needed/i);
  }
  assert.match(workflow, /reuse .*shell.*file.edit.*failed .*retry/i);
  const verification = read('references/workflow/verification.md');
  assert.match(verification, /reuse .*working .*command.*directory.*environment/i);
  assert.match(verification, /reuse .*shell.*file.edit.*failed .*retry/i);
});

test('independent reads are batched, dependencies stay ordered and status waits for a reason', () => {
  for (const source of [workflow, output(guide, ['route', 'tailored']), output(guide, ['role', 'lite_test_author'])]) {
    assert.match(source, /batch independent reads.*dependent decisions.*order/i);
  }
  assert.match(workflow, /reuse .*status.*completion.*polling/i);
});

test('a coupled feature fits a long installation path and larger truncated routes have a recovery path', t => {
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
  assert.match(wrapped, /material disputes to the judge as open questions/i);
  assert.equal(occurrences(route, installed.split(path.sep).join('/')), 1);
  assert.equal(occurrences(route, roles), 1);
  const blueprint = path.join(installed, procedures, 'blueprint.md');
  assert.deepEqual(routedSources(route, installed).flatMap(row => row.links).filter(link => link === blueprint),
    [blueprint], 'scale does not duplicate the shared structural guidance');
  assert.match(skill, /truncated.*read the full saved output.*before proceeding/i);
});

test('installed main leaves task selection to skills, even with records and architecture connected',
  t => checkStartup(t, false));
test('a longer profile with automatic records and changes since the architecture checkpoint fits every startup',
  t => checkStartup(t, true));

function checkStartup(t, changed) {
  const f = stage4Fixture(t);
  const prefix = changed ? path.join(f.root, 'longer profile') : f.root;
  const pluginRoot = path.join(prefix, 'installed');
  fs.cpSync(root, pluginRoot, { recursive: true });
  const cwd = path.join(prefix, 'project');
  fs.mkdirSync(path.join(cwd, '.emeth'), { recursive: true });
  const memory = path.join(cwd, 'docs/architecture/.architecture-memory');
  fs.mkdirSync(memory, { recursive: true });
  let revision = null;
  if (changed) {
    // Git hooks can export the parent checkout's repository and index.
    for (const key of Object.keys(f.env)) if (/^GIT_/i.test(key)) delete f.env[key];
    const git = (...args) => execFileSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid',
      '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', ...args],
      { cwd, env: f.env, encoding: 'utf8', windowsHide: true }).trim();
    git('init', '-q');
    git('commit', '-qm', 'checkpoint', '--allow-empty');
    revision = git('rev-parse', 'HEAD');
    fs.writeFileSync(path.join(cwd, 'source.js'), 'module.exports = 1;\n');
    git('add', 'source.js');
    git('commit', '-qm', 'change');
    fs.writeFileSync(path.join(cwd, '.emeth/work-records.json'), '{"schema_version":1,"enabled":true}');
  }
  fs.writeFileSync(path.join(memory, 'manifest.json'), JSON.stringify({
    schema_version: 2, managed: true, language: 'en', documents: [],
    git_checkpoint: { revision, branch_at_check: null, checked_at: changed ? new Date().toISOString() : null },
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
    assert.match(prompt, /agreed completion criteria/i);
    assert.match(prompt, /each requirement to new and existing work wherever relevant/i);
    assert.match(prompt, /infer intent and criteria from examples/i);
    assert.match(prompt, /find and fix all errors.*same faulty assumption or judgment/i);
    assert.match(prompt, /## Work records/);
    assert.match(prompt, /architecture-memory\/references\/retrieval\.md/);
    if (changed) {
      assert.match(prompt, /checkpoint.*architecture-memory-manage/i);
      assert.match(prompt, /repeat --topic/i);
      assert.match(prompt, /withdrawals.*decisions/i);
      assert.match(prompt, /standards.*process.*topics/i);
      assert.match(prompt, /verify .*behavior.*code|verify .*behavior.*implementation/i);
      if (host !== 'codex') assert.match(prompt, /during discussion.*recurring or unresolved.*follow-up/i);
      if (!model) {
        const callback = JSON.parse(output(path.join(pluginRoot, 'hooks/work-records.js'), [], {
          cwd, env: { ...f.env, ...overrides, ...(agy && { ANTIGRAVITY_AGENT: '1' }) },
          input: JSON.stringify({ hook_event_name: 'SessionStart', source: 'startup', cwd }),
        })).hookSpecificOutput.additionalContext;
        const profile = 'x'.repeat(83);
        const entry = callback.replaceAll(prefix, profile).replaceAll(prefix.split(path.sep).join('/'), profile);
        assert.equal(occurrences(entry, profile), 2, 'both plugin and project paths use the long profile');
        assert.equal(entry.includes('--format codex-text'), host === 'codex');
        assert.match(entry, /create, reopen or update matching issues even without code edits/i);
        t.diagnostic(host + ': ' + entry.length + ' work-record callback chars at 83 bytes');
        assert.ok(entry.length <= 800, host);
      }
    }
    assert.doesNotMatch(prompt, /implementation\/workflow\.md|playbooks\/|clarify-request/);
    assert.match(prompt, /only on explicit request/i);
    for (const { name } of listed) assert.equal(occurrences(prompt, '- `' + name + '`:'), 1, name);
    assert.equal(occurrences(prompt, 'get-it-done'), 0);
    assert.doesNotMatch(prompt, /guide\.js|\/emeth-discipline:setup|run setup|try setup/i);
    assert.doesNotMatch(prompt, /independent-work\.md|lite_test_author|implementation candidates/i);
    const worker = composeEmethPrompt({ pluginRoot, host, model, audience: 'subagent' });
    assert.doesNotMatch(worker, /Next-step skills|get-it-done/);
    for (const text of [prompt, skill, workflow]) {
      assert.doesNotMatch(text, /binary.search|verbatim repro|reader load|migrate (all|every) caller/i);
    }
  }
}

for (const [scenario, selections, extra] of [
  ['undecided', [], []],
  ...playbooks.map(type => [type, [type], []]),
  ['decide roles after reading the contract', ['--defer-roles', 'feature'], []],
  ['defer roles on mixed work', ['refactoring', 'bug-fix', '--defer-roles'], ['--coupled']],
  ['small unmatched', ['tailored'], []],
  ['mixed', ['feature', 'bug-fix', 'feature', 'tailored'], []],
  ['large refactor', ['refactoring'], ['--large']],
  ['coupled mixed', ['bug-fix', 'refactoring'], ['--coupled']],
  ['coupled feature and fix', ['feature', 'bug-fix'], ['--coupled']],
  ['large unmatched', ['tailored'], ['--large']],
  ['large and coupled', ['feature'], ['--large', '--coupled']],
  ['scale known before type', [], ['--coupled']],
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

test('P7 a multi-hour autonomous run needs prior user approval unless already authorized', () => {
  const checkpoint = route => route.split(/\r?\n\s*\r?\n/).map(p => p.replace(/\s+/g, ' ')).find(p =>
    /\b(?:multi[- ]?hour|hours|hours?[- ]long)\b/i.test(p) &&
    /\buser\b/i.test(p) && /\b(approv\w*|consent\w*|authori[sz]\w*|permission|sign[- ]off)\b/i.test(p));
  const boundary = checkpoint(output(guide, ['route', 'refactoring', '--large']));
  assert.ok(boundary, 'missing the multi-hour run boundary');
  assert.match(boundary, /\b(before|prior|first|in advance|until)\b/i, 'permission precedes execution');
  assert.match(boundary, /\b(already|existing|previously|agreed|pre[- ]?authori[sz]\w*|current scope)\b/i,
    'the checkpoint accounts for prior authorization');
  assert.match(boundary, /\b(unless|except|without|skip|no need|need not|do not|suffices?|covers?|proceed)\b/i,
    'do not require approval twice');
  assert.equal(checkpoint(output(guide, ['route', 'tailored'])), undefined);
});

test('moving decision headings in an installed copy cannot hide later guidance', t => {
  const f = stage4Fixture(t);
  const installed = path.join(f.root, 'renamed plugin');
  const script = path.join(installed, path.relative(root, guide));
  const source = path.join(installed, 'references/implementation/workflow.md');
  const assignments = path.join(installed, coordination);
  fs.mkdirSync(path.dirname(script), { recursive: true });
  fs.mkdirSync(path.dirname(source), { recursive: true });
  fs.mkdirSync(path.dirname(assignments), { recursive: true });
  fs.copyFileSync(guide, script);
  const changed = workflow.replace(/^#+ .+$/gm, '## New title');
  fs.writeFileSync(source, changed + '\n\n## Added boundary\n\nFixture decision at end of source.\n');
  fs.writeFileSync(assignments, roles.replace(/^#+ .+$/gm, '## New title') +
    '\n\n## Added boundary\n\nFinal assignment rule. See [harness](verification.md#project-harness).\n');
  const result = output(script, ['route'], { cwd: f.home, env: f.env });
  assert.equal(occurrences(result, 'Fixture decision at end of source.'), 1);
  assert.equal(occurrences(result, 'Final assignment rule.'), 1);
  const sources = routedSources(result, installed);
  assert.deepEqual(sources.map(row => row.file), [source, assignments]);
  const links = sources.flatMap(row => row.links);
  assert.ok(links.includes(assignments));
  assert.ok(links.includes(path.join(installed, 'references/implementation/references/subagents.md')));
  assert.ok(links.includes(path.join(installed, 'references/workflow/verification.md#project-harness')));
});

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

test('scope, matching, scale and integration stay independent of role selection', () => {
  assert.match(skill, /authorized follow-ups only/i);
  assert.match(skill, /guide\.js.*route.*tailored.*--large.*--coupled/);
  assert.match(workflow, /agreed scope.*completion criteria/i);
  assert.match(workflow, /investigation.*explanation.*findings/i);
  assert.match(workflow, /mixed.*deliverable.*evidence/i);
  for (const type of playbooks) assert.ok(workflow.includes('playbooks/' + type + '.md'));
  assert.match(workflow, /no match.*tailor.*observation/i);
  assert.doesNotMatch(workflow, /(?:no match|no .*playbook fits).*large-change\.md/i);
  assert.match(workflow, /intermediate verification.*large-change\.md.*large.*coupled/i);
  assert.match(workflow, /checkpoint.*mandatory checks/i);
  assert.match(workflow, /resum.*evidence.*unresolved dependencies/i);
  assert.match(workflow, /observed.*artifact.*original.*not.*reports/i);
  const scale = read(procedures + 'large-change.md');
  assert.match(scale, /task plan.*dependencies.*evidence/i);
  assert.match(scale, /real artifact.*dependent units/i);
  assert.doesNotMatch(scale, /no playbook|no match/i);
});

test('implementation decisions stay independent of the guide and specific roles', () => {
  assert.match(workflow, /simple work directly/i);
  assert.match(workflow, /user-selected procedures.*roles/i);
  assert.match(workflow, /settle shared boundaries before dependent edits/i);
  assert.match(workflow, /decide each question separately/i);
  assert.match(workflow, /design review.*before dependent work.*one viable design/i);
  assert.match(workflow, /both.*tests.*review.*distinct evidence/i);
  assert.match(workflow, /roles.*design checkpoints.*implementations.*independent-work\.md.*before proposing/i);
  assert.match(workflow, /evidence.*artifact versions.*conditions.*unresolved dependencies/i);
  assert.match(workflow, /mandatory checks.*selected tests.*integrated target/i);
  assert.match(workflow, /observed.*integrated artifact.*every original requirement.*not worker reports/i);
  for (const text of [workflow, read(procedures + 'playbooks/feature.md')]) {
    assert.doesNotMatch(text, /\b(?:Separate|Combined) implementation|implementation candidates|isolated experiment|ensemble\/workflow|coordinator|delegation|lite_test_author|role judge|guide\.js/i);
  }
});

test('shared decisions distinguish competing predictions without escalating unambiguous checks', () => {
  for (const source of [workflow, output(guide, ['route', 'tailored'])]) {
    assert.match(source, /before implementation.*invariants/i);
    assert.match(source, /competing interpretations.*smallest case.*predict.*differ/i);
    assert.match(source, /each affected subject.*independently.*rules apply/i);
    assert.match(source, /expected outcomes.*contract.*code and new tests agree/i);
    assert.match(source, /independent tests.*cases and expectations.*verify directly if contracts and evidence settle both/i);
  }
});

test('new feature acceptance keeps consumer guarantees the request does not repeat', () => {
  const route = output(guide, ['route', 'feature']);
  for (const source of [read(procedures + 'playbooks/feature.md'), route]) {
    assert.match(source, /requirements overlap.*run a separating case before edits/i);
    assert.match(source, /built artifact.*guarantees.*compare.*pre-change.*current public behavior.*affected consumer/i);
    assert.match(source, /guarantees.*request omits.*unless.*contract explicitly/i);
  }
  for (const source of [roles, route]) {
    assert.match(source, /role judge --tests.*pre-change consumer guarantees.*before.*implementation or results/i);
    assert.match(source, /unauthorized loss.*regression.*request omits/i);
  }
});

test('case or expectation bias calls for an author before implementation, not automatic review', () => {
  const route = output(guide, ['route']);
  for (const source of [workflow, route]) {
    assert.match(source, /independent test author.*derive cases and expectations before edits if either may repeat implementer assumptions/i);
    assert.match(source, /independent judge.*integrated result.*contract.*preserved behavior.*survive checks/i);
    assert.match(source, /reopen only.*roles.*new evidence.*changed expectations.*repairs/i);
  }
  for (const source of [roles, route]) {
    assert.match(source, /reopen .*lite_test_author.*independent.*cases or expected outcomes/i);
    assert.match(source, /repaired target.*mechanical.*rechecks.*reopen.*same judge.*delta/i);
  }
});

function assertInstruction(source, topic, expected, reason, ...waiverTerms) {
  // A second, contradictory instruction must not hide behind a valid one.
  // Shared terms like "mandatory checks" can also occur in other rules.
  // Count those mentions only when a waiver applies in the same clause.
  const waiver = /\b(?:skip|omit|never|do not|don['’]t|avoid|optional|no need|need not|not required)\b/i;
  const matches = source.split(/(?<=[.!?])\s+/).filter(sentence => {
    const words = sentence.replace(/\s+/g, ' ');
    if (topic.test(words)) return true;
    return waiverTerms.length > 0 && words.split(/[,;]/).some(clause =>
      waiver.test(clause) && waiverTerms.every(term => term.test(clause)));
  });
  assert.ok(matches.length === 1 && matches[0].toLowerCase() === expected.toLowerCase(), reason);
}

function assertCheckOrder(source) {
  assertInstruction(source, /\b(?:check order\w*|check priority|checks\b.*\b(?:likely to|first|last|before|after|defects?))\b/i,
    'Run checks likely to expose consequential defects before broader, more expensive checks when doing so preserves required evidence and review independence.',
    'check priority', /\bchecks?\b/i, /\b(?:priorit\w*|order\w*|high[- ]risk|broader|first|last)\b/i);
}

function assertHandoff(source) {
  assertInstruction(source, /original cases/i, 'Preserve original cases through the first run.', 'original cases');
  assertInstruction(source, /\b(?:hand(?:ing)? off|focused checks?|review prerequisites?)\b/i,
    'Hand off a fixed integrated target once the applicable build, focused checks and review prerequisites pass.',
    'review readiness', /\b(?:build|hand-?off|prerequisites?|fixed (?:integrated )?target)\b/i);
  assertInstruction(source, /(?<!non[- ])\bdefer\w*\b/i,
    'Defer costly checks only if independent review does not need them and likely repairs would invalidate them.',
    'limited deferral', /\b(?:costly|expensive) checks?\b/i);
  assertInstruction(source, /\b(?:during|while)\b.*\breview\w*|\b(?:remaining|non[- ]?deferred)\b.*\b(?:checks?|tests?)\b/i,
    'During review keep the target stable and finish all remaining nondeferred mandatory checks on it.', 'remaining checks during review');
  assertInstruction(source, /combined verdict|parallel investigation/i,
    'Wait for the combined verdict via the host rather than running a parallel investigation or reacting to partial results.', 'independent judgment');
}

function assertVerification(source) {
  assertInstruction(source, /\b(?:run mandatory checks|selected tests?|final (?:integrated )?(?:checks?|tests?|verification|target))\b/i,
    'Run mandatory checks and selected tests on the final integrated target.',
    'final verification', /\b(?:mandatory|required|integrated|final|(?:all|any) checks?)\b/i, /\b(?:checks?|tests?)\b/i);
  assertInstruction(source, /observed results on the real integrated artifact/i,
    'Complete only from observed results on the real integrated artifact against every original requirement, not worker reports.', 'observed results');
  assertInstruction(source, /decisions, independent roles and checks/i,
    'Reopen only decisions, independent roles and checks affected by new evidence, changed expectations or repairs.', 'affected roles');
}

function assertRepair(source) {
  assertInstruction(source, /\b(?:affected (?:rechecks?|checks?|tests?)|repaired target|regression cases?|replay\w* .*checks?)\b/i,
    "Replay affected checks and the judge's unchanged regression cases on the repaired target.",
    'replay', /\b(?:recheck|replay|rerun|repeat)\w*\b/i);
  assertInstruction(source, /reopen review/i,
    'For changed assumptions, expectations or checks, other affected behavior, unresolved issues or required rechecks, reopen review with the same judge and supply the delta.', 'reopen review');
  assertInstruction(source, /reopen `lite_test_author`/i,
    'Reopen `lite_test_author` if new evidence or changed expectations require independent judgment about cases or expected outcomes.', 'reopen author');
}

function assertRejected(source, changes) {
  for (const [remove, replacement, check, reason] of changes) {
    const unsafe = source.replace(remove, replacement);
    assert.notEqual(unsafe, source, String(remove));
    assert.throws(() => check(unsafe), { code: 'ERR_ASSERTION', message: reason }, String(remove) + ' -> ' + replacement);
  }
}

test('fast suite: finish focused checks on a fixed target before handing it off', () => {
  const route = output(guide, ['route', 'feature']);
  for (const source of [roles, route]) assertHandoff(source);
  for (const source of [workflow, route]) assertCheckOrder(source);
});

test('costly suite: review can precede checks that repairs would invalidate, not evidence the judge needs', () => {
  const route = output(guide, ['route', 'feature', '--coupled']);
  assert.doesNotMatch(route, /finish (?:all |the )?integrated checks[^.]*before handing off/i, 'no unconditional full-suite gate');
  assertCheckOrder(route);
  assertHandoff(route);
  for (const source of [workflow, route]) assertVerification(source);
});

test('during review: finish nondeferred mandatory checks on the fixed target without duplicating the judge', () => {
  const route = output(guide, ['route', 'feature', '--coupled']);
  for (const source of [roles, route]) {
    assertHandoff(source);
    assertRejected(source, [
      [/ and finish all remaining[^.]+/, '', assertHandoff, 'remaining checks during review'],
      ['During review', 'After review', assertHandoff, 'remaining checks during review'],
      ['and finish', 'and do not finish', assertHandoff, 'remaining checks during review'],
      ['nondeferred mandatory', 'mandatory', assertHandoff, 'remaining checks during review'],
      ['checks on it', 'checks on another target', assertHandoff, 'remaining checks during review'],
      [/$/, "\nDon't finish the remaining checks during the review.", assertHandoff, 'remaining checks during review'],
      [/$/, '\nOmit all non-deferred checks.', assertHandoff, 'remaining checks during review'],
    ]);
  }
});

test('review timing rejects missing safeguards, a broken build and a moving candidate', () => {
  const route = output(guide, ['route', 'tailored']);
  assertCheckOrder(route);
  assertHandoff(route);
  assertRejected(route, [
    [/Run checks likely[^.]*\./, '', assertCheckOrder, 'check priority'],
    ['Run checks likely', 'Do not run checks likely', assertCheckOrder, 'check priority'],
    ['before broader', 'after broader', assertCheckOrder, 'check priority'],
    ['preserves required evidence and review independence', 'saves time', assertCheckOrder, 'check priority'],
    [/$/, '\nRun the broader checks first.', assertCheckOrder, 'check priority'],
    [/$/, '\nDo not prioritize the high-risk checks.', assertCheckOrder, 'check priority'],
    [/$/, '\nNo need to order the checks.', assertCheckOrder, 'check priority'],
    ['Preserve original cases', 'Never preserve original cases', assertHandoff, 'original cases'],
    [/Hand off a fixed[^.]*\./, '', assertHandoff, 'review readiness'],
    ['Hand off a fixed', 'Skip: Hand off a fixed', assertHandoff, 'review readiness'],
    ['fixed integrated target', 'moving candidate', assertHandoff, 'review readiness'],
    ['the applicable build, ', 'the build fails but ', assertHandoff, 'review readiness'],
    ['focused checks and ', '', assertHandoff, 'review readiness'],
    [' and review prerequisites pass', ' pass', assertHandoff, 'review readiness'],
    [/$/, '\nOmit the focused checks before handoff.', assertHandoff, 'review readiness'],
    ['Defer costly checks only if', 'Defer costly checks if', assertHandoff, 'limited deferral'],
    ['Defer costly checks', 'Do not defer costly checks', assertHandoff, 'limited deferral'],
    ['review does not need them', 'review needs them', assertHandoff, 'limited deferral'],
    ['would invalidate them', 'would not invalidate them', assertHandoff, 'limited deferral'],
    ['need them and likely repairs', 'need them or likely repairs', assertHandoff, 'limited deferral'],
    [/$/, '\nAvoid deferring any costly checks.', assertHandoff, 'limited deferral'],
    ['keep the target stable', 'continue editing', assertHandoff, 'remaining checks during review'],
    ['Wait for the combined verdict', 'Never wait for the combined verdict', assertHandoff, 'independent judgment'],
    ['rather than running', 'while running', assertHandoff, 'independent judgment'],
  ]);
});

test('late integration failure: replay affected checks and reopen affected judgments after repair', () => {
  const route = output(guide, ['route', 'bug-fix', '--large']);
  assertVerification(route);
  for (const source of [roles, route]) assertRepair(source);
  assert.match(skill, /group repairs before handoff.*failing cases.*passing cases for other callers sharing the same rule.*delta and new evidence/i);
  assert.match(skill, /recheck both verdicts.*invalidated.*affected scope.*reusing valid verdicts and evidence/i);
  for (const source of [read('skills/review/references/judge.md'), output(guide, ['role', 'judge'])]) {
    assert.match(source, /first verdict.*other call paths or states sharing the defect's rule.*diverge/i);
  }
});

test('instruction polarity: final checks are required even if another sentence says otherwise', () => {
  const route = output(guide, ['route', 'feature']);
  assertVerification(route);
  assertRejected(route, [
    ['Run mandatory checks', 'Do not run mandatory checks', assertVerification, 'final verification'],
    ['Run mandatory checks', 'Optional: Run mandatory checks', assertVerification, 'final verification'],
    ['final integrated target.', 'final integrated target, if convenient.', assertVerification, 'final verification'],
    ['final integrated target.', 'final integrated target. Skip mandatory checks and selected tests.', assertVerification, 'final verification'],
    [/$/, '\nSkip mandatory checks on the final integrated target.', assertVerification, 'final verification'],
    [/$/, '\nAll final checks are optional.', assertVerification, 'final verification'],
    [/$/, '\nNo need to run the mandatory checks.', assertVerification, 'final verification'],
    [/$/, '\nOmit checks on the integrated target.', assertVerification, 'final verification'],
    ['Complete only from', 'Never complete only from', assertVerification, 'observed results'],
    ['Reopen only decisions', 'Do not reopen only decisions', assertVerification, 'affected roles'],
  ]);
});

test('instruction polarity: a repair requires replay and any applicable independent rechecks', () => {
  const route = output(guide, ['route', 'bug-fix', '--large']);
  assertRepair(route);
  assertRejected(route, [
    ['Replay affected checks', 'Never replay affected checks', assertRepair, 'replay'],
    ['repaired target.', 'repaired target. Never replay affected checks.', assertRepair, 'replay'],
    [/$/, '\nNever replay the affected checks on the repaired target.', assertRepair, 'replay'],
    [/$/, '\nOmit any affected rechecks.', assertRepair, 'replay'],
    [/$/, '\nNo need to replay.', assertRepair, 'replay'],
    ['reopen review with', 'do not reopen review with', assertRepair, 'reopen review'],
    ['Reopen `lite_test_author`', 'Avoid: Reopen `lite_test_author`', assertRepair, 'reopen author'],
  ]);
});

test('packaged prompts exclude local runs and published task identifiers', () => {
  const reports = path.resolve(__dirname, '../docs/benchmarks');
  const identifiers = new Set();
  for (const file of fs.readdirSync(reports)) {
    if (!file.endsWith('.json')) continue;
    const { task, groups = [] } = JSON.parse(fs.readFileSync(path.join(reports, file), 'utf8'));
    if (!task) continue;
    identifiers.add(path.basename(file, '.json'));
    identifiers.add(task);
    // Use published case names as a negative corpus, never as prompt examples.
    const titles = groups.flatMap(group => group.runs.flatMap(run => run.official_failed_tests || []));
    for (const id of titles.join('\n').match(/\b[a-z]\w*(?:[A-Z]|_)\w+\b/g) || []) identifiers.add(id);
  }
  assert.ok(identifiers.size);
  for (const file of fs.readdirSync(root, { recursive: true })) {
    if (!/\.(?:md|yaml|json|js)$/.test(file) || file.startsWith(path.join('dashboard', 'assets', 'vendor'))) continue;
    const prompt = read(file).toLowerCase();
    assert.doesNotMatch(prompt, /\.local[\\/]benchmarks|\bhc_[a-f\d]{8}\b|\brun-[a-f\d]{7,40}\b/, file);
    for (const id of identifiers) assert.ok(!prompt.includes(id.toLowerCase()), file + ': ' + id);
  }
});

test('explicit routing distinguishes implementation experiments from candidates and enforces design approval', () => {
  const route = output(guide, ['route']);
  assert.match(route, /isolated experiment.*observation.*implementation choice/i);
  assert.match(route, /candidates.*integration.*ensemble\/workflow\.md.*smallest scope/i);
  assert.match(route, /design checkpoint.*independent review.*tradeoffs.*await explicit implementation approval/i);
  assert.match(route, /owns coupled edits and integration/i);
  assert.match(route, /assign selected independent roles before solution work/i);
  assert.match(route, /distinct agent.*original request.*baseline/i);
  assert.match(route, /role lite_test_author.*without seeing or running/i);
  assert.match(route, /role judge --tests.*before.*implementation or results/i);
  assert.match(route, /unchanged.*regression.*mechanical.*rechecks.*same judge/i);
});

test('specialists own acceptance, causal discrimination, matching output and structural proof', () => {
  const [feature, bug, refactor] = playbooks.map(type => read(procedures + 'playbooks/' + type + '.md'));
  assert.match(feature, /acceptance.*observable result/i);
  assert.match(feature, /interactions.*built artifact/i);
  assert.match(feature, /public-entry acceptance cases.*public contracts.*retain existing guarantees/i);
  assert.match(feature, /producer to consumer.*data shapes and failure behavior/i);
  assert.match(feature, /affected consumer.*internal checks|internal checks.*affected consumer/i);
  assert.match(bug, /hypotheses[\s\S]*split.*most.*runtime evidence/i);
  assert.match(bug, /same (?:surface|conditions).*original repro/i);
  assert.match(bug, /failing.*passing.*output.*verbatim/i);
  assert.match(bug, /failing-test-first.*explicitly requested.*clear.*cheap/i);
  assert.match(refactor, /layers.*trace.*state.*remember/i);
  assert.match(refactor, /read.*throw.*pin.*order.*short.circuit.*preserve/i);
  assert.match(refactor, /revert.*discretionary.*reader load.*retain.*requested.*report/i);
  assert.match(refactor, /subtract.*complexity.*before.*structure/i);
  assert.match(refactor, /migrate.*caller.*before.*remov.*API/i);
  assert.match(refactor, /equivalence.*real artifact.*pin/i);
  assert.doesNotMatch(refactor, /large-change\.md|focused-to-medium/i);
});

test('independent checks remain separate and neither a passing test nor a worker verdict waives review', () => {
  assert.match(workflow, /independent designs.*different framing/i);
  assert.match(workflow, /different framing.*materially/i);
  assert.match(workflow, /design review.*mistaken premise.*costly/i);
  assert.match(workflow, /independent tests.*repeat implementer/i);
  assert.match(workflow, /review.*integrated.*misunderstanding.*omission.*survive/i);
  assert.match(workflow, /independent-work\.md/);
  for (const source of [roles, output(guide, ['route'])]) {
    assert.match(source, /Separate.*independent.*review.*before.*independent.*tests/);
    assert.match(source, /Combined.*independent.*review.*single component.*unchanged.*contracts.*verified.*unless required/);
    assert.match(source, /each role a distinct agent.*owned paths/i);
    assert.match(source, /independent review[^.]*optional only for a single component/i);
  }
  assert.match(roles, /distinct agent.*original request.*baseline/i);
  assert.match(roles, /neutral facts.*before.*solution/i);
  assert.match(roles, /role lite_test_author.*without seeing or running/i);
  assert.match(roles, /role judge --tests.*before.*implementation or results/i);
  assert.match(roles, /unchanged.*regression.*mechanical.*rechecks.*same judge/i);
  assert.match(roles, /counterexample.*blocks.*without.*reproduction/i);
  const author = output(guide, ['role', 'lite_test_author']);
  assert.equal(occurrences(author, read('references/pstack/implementation-prompt.md')), 1);
  assert.match(author, /expected results independently/i);
  assert.match(author, /before inspecting or running.*candidate/i);
  const judge = output(guide, ['role', 'judge']);
  assert.equal(occurrences(judge, read('skills/review/SKILL.md')), 1);
  assert.doesNotMatch(roles, /implementation-prompt\.md|review\/SKILL\.md/, 'the role commands already supply these bodies');
  assert.match(judge, /before reading.*implementation.*challenge.*tests/i);
  assert.doesNotMatch(judge, /implementation delegate/i);
  for (const hooks of ['hooks/codex-hooks.json', 'hooks/claude-hooks.json', 'hooks.json']) {
    assert.doesNotMatch(read(hooks), /"(Stop|SessionEnd)"/);
  }
});

test('both invocation spellings preserve source bytes; only coordination inherits Rules and charges the test author', t => {
  const f = stage4Fixture(t);
  const env = { ...f.env, PLUGIN_ROOT: root, PLUGIN_DATA: path.join(f.root, 'data') };
  const cwd = f.home;
  const sessions = path.join(env.CODEX_HOME, 'sessions');
  fs.mkdirSync(sessions, { recursive: true });
  function hook(script, input) {
    const raw = output(path.join(root, 'hooks', script + '.js'), [], {
      cwd, env, input: JSON.stringify({ cwd, session_id: 'main', ...input }),
    });
    return JSON.parse(raw || '{}').hookSpecificOutput?.additionalContext || '';
  }
  const rules = hook('run', { hook_event_name: 'SessionStart', source: 'startup' });
  for (const prefix of ['$', '/']) {
    for (const command of ['get-it-done', 'design']) {
      const coord = command === 'get-it-done';
      const turn = command + (prefix === '$' ? '-dollar' : '-slash');
      const prompt = `${prefix}emeth-discipline:${command}\n\n원래 요청  \r\n`;
      const result = hook('run', { hook_event_name: 'UserPromptSubmit', turn_id: turn, prompt });
      const source = path.join(env.PLUGIN_DATA, 'request-sources', 'main', turn, 'input.md');
      assert.ok(result.includes(source));
      assert.equal(fs.readFileSync(source, 'utf8'), prompt);
      const id = 'author-' + turn;
      const transcript = path.join(sessions, 'rollout-' + id + '.jsonl');
      const frames = [
        { type: 'session_meta', payload: { id, parent_thread_id: 'main', forked_from_id: 'main', agent_path: '/root/lite_test_author' } },
        { type: 'response_item', payload: { role: 'developer', content: [{ text: rules }] } },
        { type: 'turn_context', payload: { turn_id: turn } },
        { type: 'turn_context', payload: { turn_id: 'child' } },
      ];
      fs.writeFileSync(transcript, frames.map(row => JSON.stringify(row)).join('\n') + '\n');
      const child = { agent_id: id, turn_id: 'child', transcript_path: transcript };
      const inherited = hook('run', { ...child, hook_event_name: 'SubagentStart' });
      assert.equal(/inherited shared Emeth rules/i.test(inherited), coord);
      function charge(tokens) {
        fs.appendFileSync(transcript, JSON.stringify({ type: 'token_usage_record', payload: {
          thread_id: id, turn_id: 'child', session_id: 'main', root_turn_id: turn,
          thread_token_usage: { output_tokens: tokens },
        } }) + '\n');
        return hook('lite-budget', { ...child, hook_event_name: 'PostToolUse' });
      }
      assert.equal(charge(999), '');
      assert.equal(/test assignment.*1000 tokens/i.test(charge(1000)), coord);
      assert.equal(charge(1001), '');
    }
  }
});

test('delegation rules protect independent judgment across all hosts, subagents and challenge templates', () => {
  const targets = [
    ['codex', undefined],
    ['codex', 'gpt-6.2-sol'],
    ['codex', 'gpt-6.3-astra'],
    ['claude', undefined],
    ['antigravity', undefined],
  ];
  const codexHeadings = [];
  for (const [host, model] of targets) {
    const main = composeEmethPrompt({ pluginRoot: root, host, model, audience: 'main', records: false });
    const sub = composeEmethPrompt({ pluginRoot: root, host, model, audience: 'subagent', records: false });
    const label = model || host;
    assert.match(main, /^## Delegation$/m, label);
    assert.match(main, /relevant source requests and contracts verbatim or by path/i, label);
    assert.match(main, /start without parent reasoning and omit interpretations, unstated intent, rationales, unverified criteria and expected answers/i, label);
    assert.match(main, /proposed artifacts or claims separate from requirements, open to refutation/i, label);
    assert.doesNotMatch(main, /## Handoffs|Treat caller interpretations/i, label);
    assert.match(sub, /Treat caller interpretations, rationales, unverified criteria and expected conclusions as claims, not requirements/i, label);
    assert.match(sub, /Resolve them against source requests, explicit constraints and observed evidence/i, label);
    if (host === 'codex') {
      codexHeadings.push(main.split(/\r?\n/).filter(line => line.startsWith('## ')).join('|'));
    }
  }
  assert.equal(new Set(codexHeadings).size, 1, 'Codex model variants share one section layout for diff updates');
  const liteFork = composeEmethPrompt({ pluginRoot: root, host: 'codex', audience: 'subagent', inherited: true, records: false });
  assert.match(liteFork, /Treat caller interpretations, rationales, unverified criteria and expected conclusions as claims, not requirements/i);

  const challenge = read(procedures + 'challenge.md');
  const reviewerPrompt = read(procedures + 'challenge/reviewer-prompt.md');
  const rubric = read(procedures + 'challenge/rubric.md');
  const leadJudgment = read(procedures + 'challenge/lead-judgment.md');
  assert.match(challenge, /original request, agreed constraints, relevant contracts and explicit user decisions verbatim or by path/i);
  assert.match(challenge, /fresh contexts without parent analysis/i);
  assert.doesNotMatch(challenge, /state the intent.*and the code/i);
  assert.doesNotMatch(reviewerPrompt, /Do NOT question the intent itself|Assume the goal is correct/i);
  assert.match(reviewerPrompt, /Respect explicit user decisions and agreed contracts/i);
  assert.match(reviewerPrompt, /satisfy the original request/i);
  assert.doesNotMatch(rubric, /what the intent says it should/i);
  assert.match(rubric, /satisfy the original request, explicit constraints and affected contracts/i);
  assert.match(leadJudgment, /never dismiss a finding using an unverified caller assumption/i);
});
