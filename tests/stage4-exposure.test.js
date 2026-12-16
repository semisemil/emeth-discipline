'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { parse } = require('yaml');
const { listExplicitOnlySkills, composeEmethPrompt } = require('../plugins/emeth-discipline/lib/rules-prompt');
const { stage4Fixture } = require('./helpers/stage4-fixture');

const root = path.resolve(__dirname, '../plugins/emeth-discipline');
const read = (name, file) => fs.readFileSync(path.join(root, 'skills', name, file), 'utf8');

test('authors and prevention investigators are selectable without an explicit command', () => {
  const listed = listExplicitOnlySkills(root).map(s => s.name);
  for (const name of ['correct', 'make-skill']) {
    const skill = read(name, 'SKILL.md');
    assert.equal(parse(skill.split('---', 2)[1])['disable-model-invocation'], undefined);
    assert.equal(parse(read(name, 'agents/openai.yaml')).policy.allow_implicit_invocation, true);
    assert.doesNotMatch(skill, /explicit request only/i);
    assert.doesNotMatch(read(name, 'SPEC.md'), /명시적으로 호출.*때만/);
    assert.ok(!listed.includes(name));
  }
  assert.ok(listed.includes('settings'));
});

test('the main explicit list follows the package, without an automatic Setup pitch or a subagent list', t => {
  const f = stage4Fixture(t);
  const pluginRoot = path.join(f.root, 'plugin');
  fs.cpSync(path.join(root, 'skills'), path.join(pluginRoot, 'skills'), { recursive: true });
  const setup = path.join(pluginRoot, 'skills/setup');
  fs.mkdirSync(setup, { recursive: true });
  fs.writeFileSync(path.join(setup, 'SKILL.md'), '---\nname: setup\ndescription: Explicit request only: fixture setup.\ndisable-model-invocation: true\n---\n');
  assert.ok(listExplicitOnlySkills(pluginRoot).some(s => s.name === 'setup'));
  for (const host of ['codex', 'claude', 'antigravity']) {
    const main = composeEmethPrompt({ pluginRoot, host, records: false });
    assert.equal(main.split('fixture setup.').length, 2);
    assert.doesNotMatch(main, /\/emeth-discipline:setup|setup status|setup restore|run setup|try setup/i);
    assert.doesNotMatch(composeEmethPrompt({ pluginRoot, host, audience: 'subagent' }), /fixture setup/);
  }
  fs.writeFileSync(path.join(setup, 'SKILL.md'), '---\nname: setup\ndescription: test\n---\n');
  assert.ok(!listExplicitOnlySkills(pluginRoot).some(s => s.name === 'setup'));
  assert.deepEqual(fs.readdirSync(f.paths.dir), []);
});

test('correct separates an ordinary fix from prevention, with approval before edits and real-path checks', () => {
  const body = read('correct', 'SKILL.md');
  const spec = read('correct', 'SPEC.md');
  assert.match(body, /recurring project mistakes.*specified incident.*isolated bug fix.*simple correction/i);
  assert.match(body, /current conversation and the specified incidents/);
  assert.match(body, /two or more independent incidents share a cause.*recurrence unconfirmed/);
  assert.match(body, /by design.*types, lint or CI.*test/);
  assert.match(body, /investigation ends with the proposal.*explicit approval.*cause.*prevention mechanism.*edit targets.*before editing/i);
  assert.match(body, /actual development or CI path.*past mistake fails and valid cases pass/);
  assert.match(body, /matching case and an allowed exception/);
  assert.match(body, /guidance, not automated blocking/);
  assert.match(spec, /이번 한 건이 다시 생기지 않게.*승인 후에만 수정/);
  assert.match(spec, /화면이 멈춰.*일반 결함 수정/);
});

test('make-skill distinguishes using a skill from authoring; SPEC comes first with its omission exception', () => {
  const body = read('make-skill', 'SKILL.md');
  const spec = read('make-skill', 'SPEC.md');
  assert.match(body, /Not for using an existing skill/);
  assert.match(body, /Start from.*SPEC\.md.*otherwise establish.*boundaries.*expected behavior.*cases before editing/);
  assert.match(body, /model-independent.*representative inputs with observable results/);
  assert.match(body, /model-specific.*runtime procedures.*not in .*SPEC\.md/);
  assert.match(body, /Write .*SPEC\.md.*unless the user asks to omit it, then write.*SKILL\.md/);
  assert.match(body, /Diagnose and revise.*skill-revision\.md/);
  assert.match(body, /existing skill on the target model first.*same model, environment, and inputs/);
  assert.match(body, /After creating a skill, check the representative cases/);
  assert.match(spec, /기존 스킬을 사용하며 스킬이나 명세를 수정하지 않는다/);
  assert.match(spec, /생략을 요청하지 않는 한.*SPEC\.md.*먼저/);
});
