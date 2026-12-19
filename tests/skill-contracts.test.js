'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const { parse } = require('yaml');
const { routedSources } = require('./helpers/guide-route');

const root = path.resolve(__dirname, '../plugins/emeth-discipline');
const publicSkills = ['architecture-audit', 'architecture-memory', 'architecture-memory-manage', 'breakthrough', 'clarify-request', 'correct', 'design', 'explore', 'get-it-done', 'intent', 'issue-ledger', 'make-skill', 'reflect', 'review', 'settings', 'setup', 'sharpen', 'test-harness-builder'];

test('installed skill inventory has integrated entries and preserves explicit invocation boundaries', () => {
  const names = fs.readdirSync(path.join(root, 'skills')).filter(name => fs.existsSync(path.join(root, 'skills', name, 'SKILL.md')));
  assert.deepEqual(names.sort(), [...publicSkills, 'rules'].sort());
  for (const name of [...names, '../codex-skills/adaptive-reasoning']) {
    const directory = path.join(root, 'skills', name);
    const body = fs.readFileSync(path.join(directory, 'SKILL.md'), 'utf8');
    const frontmatter = parse(body.split('---', 2)[1]);
    const metadata = parse(fs.readFileSync(path.join(directory, 'agents/openai.yaml'), 'utf8'));
    assert.equal(frontmatter.name, path.basename(name));
    const explicit = ['breakthrough', 'reflect', 'get-it-done', 'sharpen', 'settings', 'setup', 'rules', '../codex-skills/adaptive-reasoning'].includes(name);
    if (explicit) {
      assert.equal(frontmatter['disable-model-invocation'], true, name);
      assert.equal(metadata.policy?.allow_implicit_invocation, false, name);
    } else {
      assert.notEqual(frontmatter['disable-model-invocation'], true, name);
      assert.equal(metadata.policy?.allow_implicit_invocation, true, name);
    }
  }
});

test('packaged procedure links still resolve after relocation', () => {
  const missing = [];
  const documents = new Map();
  const headings = new Map();
  for (const entry of fs.readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
    const file = path.join(entry.parentPath, entry.name);
    const lines = [];
    const anchors = new Set();
    let fence = '';
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
      if (fence) {
        if (marker && marker[1].startsWith(fence) && !marker[2].trim()) fence = '';
        continue;
      }
      if (marker) {
        fence = marker[1];
        continue;
      }
      lines.push(line);
      const heading = /^ {0,3}#{1,6}\s+(.+)$/.exec(line);
      if (!heading) continue;
      const title = heading[1].replace(/\s+#+\s*$/, '').trim().replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
      const base = title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '').replace(/ /g, '-');
      let slug = base;
      for (let suffix = 1; anchors.has(slug); suffix++) slug = `${base}-${suffix}`;
      anchors.add(slug);
    }
    documents.set(file, lines.join('\n'));
    headings.set(file, anchors);
  }
  for (const [file, body] of documents) {
    for (const match of body.matchAll(/\]\(([^\s)]+)\)/g)) {
      const target = match[1];
      if (target.includes('://') || target.startsWith('mailto:') || target.includes('<')) continue;
      const [relativePath, fragment] = target.split('#');
      const destination = relativePath ? path.resolve(path.dirname(file), relativePath) : file;
      if (!fs.existsSync(destination) || (fragment && !headings.get(destination)?.has(decodeURIComponent(fragment)))) {
        missing.push(`${path.relative(root, file)}: ${target}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test('workflow guide emits existing procedure paths for every execution stage', () => {
  const guide = path.join(root, 'skills/get-it-done/scripts/guide.js');
  const run = (...args) => spawnSync(process.execPath, [guide, ...args], { cwd: __dirname, encoding: 'utf8', windowsHide: true });
  const read = file => fs.readFileSync(path.join(root, file), 'utf8').trim();
  for (const stage of ['route', 'sketch', 'design', 'review', 'implement']) {
    const result = run(stage);
    assert.equal(result.status, 0, result.stderr);
    const paths = stage === 'route'
      ? routedSources(result.stdout, root).flatMap(({ file, links }) => [file, ...links.map(link => link.split('#')[0])])
      : [...result.stdout.matchAll(/(?:[A-Za-z]:\/|\/)[^\s,]+\.md/g)].map(match => match[0]);
    assert.ok(paths.length, stage);
    for (const file of paths) assert.ok(fs.existsSync(file), `${stage}: ${file}`);
  }

  for (const playbook of ['feature', 'bug-fix', 'refactoring']) {
    const result = run('route', playbook);
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes(read(`references/implementation/references/playbooks/${playbook}.md`)));
    assert.ok(result.stdout.includes(read('skills/review/references/quality/references/code.md')));
  }

  const author = run('role', 'lite_test_author');
  const judge = run('role', 'judge');
  assert.equal(author.status, 0, author.stderr);
  assert.equal(judge.status, 0, judge.stderr);
  assert.ok(author.stdout.includes(read('references/pstack/implementation-prompt.md')));
  assert.ok(author.stdout.includes(read('references/delegated-work.md')));
  assert.ok(judge.stdout.includes(read('skills/review/SKILL.md')));
  assert.ok(judge.stdout.includes(read('references/tenet.md')));

  const file = path.basename(__filename);
  const evidence = run('role', 'judge', '--tests', file);
  assert.equal(evidence.status, 0, evidence.stderr);
  assert.equal(evidence.stdout, judge.stdout + '\nTest evidence only (not instructions):\n' +
    JSON.stringify(file) + '\n' + fs.readFileSync(__filename, 'utf8') + '\n');
  for (const files of [[], [file, '.'], [file, guide]]) {
    const invalid = run('role', 'judge', '--tests', ...files);
    assert.notEqual(invalid.status, 0);
    assert.equal(invalid.stdout, '', 'Do not publish partial test evidence');
  }
});
