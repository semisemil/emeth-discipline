'use strict';

const test = require('node:test');
const { hostIndependentEnv } = require('./helpers/host-environment');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { readInbox, setDisposition } = require('../plugins/emeth-discipline/dashboard/inbox');
const { registerProject, getRegistryPath } = require('../plugins/emeth-discipline/dashboard/registry');

test('ordinary Codex hook supplies a writer and recording preserves the review state', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'emeth-work-record-'));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  const env = { ...hostIndependentEnv(), APPDATA:root, XDG_CONFIG_HOME:root, PLUGIN_ROOT:path.resolve('plugins/emeth-discipline') };
  const registryPath = getRegistryPath({env});
  const registered = registerProject(root,{registryPath}).project;
  const input = {hook_event_name:'UserPromptSubmit',session_id:'test-chat',turn_id:'first',cwd:root,prompt:'Check this file'};
  const run = (file,args,stdin) => execFileSync(process.execPath,[path.join(env.PLUGIN_ROOT,file),...args],{env,cwd:root,input:stdin,encoding:'utf8'});
  const prompt = () => run('hooks/run.js',[],JSON.stringify(input));
  assert.doesNotMatch(prompt(), /inbox\.js/);
  record();
  assert.equal(fs.existsSync(path.join(path.dirname(registryPath),'work-items.sqlite')),false);
  run('skills/settings/scripts/settings.js',['inbox','on']);
  assert.equal(JSON.parse(fs.readFileSync(path.join(root,'emeth/settings.json'),'utf8')).inbox,true);
  const hook = JSON.parse(prompt());
  assert.match(hook.hookSpecificOutput.additionalContext,/inbox\.js.*test-chat.*first/);
  function record() {
    run('dashboard/inbox.js',['test-chat','first','result','File check','(C:/Proofline/plugins/emeth-discipline/skills/rules/codex.md:15)\n\n*(../../src/python/addons/builtin/image*data/addon_pack.py)&#x20;']);
  }
  record();
  const load = () => readInbox([registered],{registryPath});
  const item = load().items[0];
  run('skills/settings/scripts/settings.js',['inbox','off']);
  assert.doesNotMatch(prompt(), /inbox\.js/);
  run('dashboard/inbox.js',['test-chat','second','result','Disabled','Should not be recorded']);
  assert.deepEqual(load().items,[item]);
  assert.ok(setDisposition([registered],item.key,'later',{registryPath}));
  run('skills/settings/scripts/settings.js',['inbox','on']);
  record();
  assert.equal(load().items[0].state,'later');
  assert.ok(setDisposition([registered],item.key,'done',{registryPath}));
  assert.equal(load().items[0].state,'done');
});

test('claude prompt hook follows the shared opt-in and supplies a usable task identity', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'emeth-inbox-hook-'));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  const plugin = path.resolve('plugins/emeth-discipline');
  const env = { ...hostIndependentEnv(), APPDATA:root, XDG_CONFIG_HOME:root, PLUGIN_ROOT:'', PLUGIN_DATA:'',
    CLAUDE_PLUGIN_ROOT:plugin, CLAUDE_PLUGIN_DATA:root };
  const options = {registryPath:getRegistryPath({env})};
  const project = registerProject(root,options).project;
  const run = (file,args,input) => execFileSync(process.execPath,[path.join(plugin,file),...args],{env,cwd:root,input,encoding:'utf8'});
  const submit = () => run('hooks/run.js',[],JSON.stringify({hook_event_name:'UserPromptSubmit',cwd:root,
    session_id:'chat',prompt:'Inspect the result'}));
  assert.doesNotMatch(submit(),/dashboard[\\/]inbox\.js/);
  run('skills/settings/scripts/settings.js',['inbox','on']);
  const context = JSON.parse(submit()).hookSpecificOutput.additionalContext;
  const match = context.match(/inbox\.js" "([^"]+)" "([^"]+)"/);
  assert.ok(match);
  assert.ok(match[1].startsWith('claude:'));
  run('dashboard/inbox.js',[match[1],match[2],'result','Completed','Ready for review']);
  assert.equal(readInbox([project],options).items[0].text,'Ready for review');
  run('skills/settings/scripts/settings.js',['inbox','off']);
  assert.doesNotMatch(submit(),/dashboard[\\/]inbox\.js/);
});

test('Antigravity prompt hook uses a stable namespaced inbox task per transcript turn', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'emeth-agy-inbox-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const plugin = path.resolve('plugins/emeth-discipline');
  const env = { ...hostIndependentEnv(), APPDATA: root, XDG_CONFIG_HOME: root, PLUGIN_ROOT: plugin,
    PLUGIN_DATA: '', ANTIGRAVITY_AGENT: '1', ANTIGRAVITY_APP_DATA_DIR: path.join(root, 'agy') };
  const options = { registryPath: getRegistryPath({ env }) };
  const project = registerProject(root, options).project;
  const transcriptPath = path.join(root, 'transcript_full.jsonl');
  const run = (file, args, input) => execFileSync(process.execPath, [path.join(plugin, file), ...args], { env, cwd: root, input, encoding: 'utf8' });
  const submit = () => JSON.parse(run('hooks/antigravity.js', [], JSON.stringify({
    hookEventName: 'PreInvocation', cwd: root, conversationId: 'chat', rootConversationId: 'chat',
    invocationNum: 0, lastUserInput: 'Inspect the result', transcriptPath,
  })));
  fs.writeFileSync(transcriptPath, '{"type":"USER_INPUT","step_index":0}\n');
  assert.deepEqual(submit(), {});
  run('skills/settings/scripts/settings.js', ['inbox', 'on']);
  for (const step of [7, 14]) {
    fs.appendFileSync(transcriptPath, JSON.stringify({ type: 'USER_INPUT', step_index: step }) + '\n');
    const text = submit().injectSteps[0].systemMessage.systemMessage;
    const match = text.match(/inbox\.js" "([^"]+)" "([^"]+)"/);
    assert.deepEqual(match.slice(1), ['antigravity:chat', `step-${step}`]);
    run('dashboard/inbox.js', [match[1], match[2], 'result', 'Completed', `Turn ${step}`]);
    assert.deepEqual(submit(), {});
  }
  assert.deepEqual(readInbox([project], options).items.map(item => item.text).sort(), ['Turn 14', 'Turn 7']);
  run('skills/settings/scripts/settings.js', ['inbox', 'off']);
  fs.appendFileSync(transcriptPath, '{"type":"USER_INPUT","step_index":21}\n');
  assert.deepEqual(submit(), {});
});
