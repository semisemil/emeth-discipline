'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const { hostIndependentEnv } = require('./helpers/host-environment');
const repo = path.resolve(__dirname, '../plugins/emeth-discipline');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'emeth-migration-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const write = (name, value) => {
    const target = path.join(root, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, value);
  };
  const read = name => fs.readFileSync(path.join(root, name), 'utf8');
  const env = { ...hostIndependentEnv(), APPDATA: path.join(root, 'config'), XDG_CONFIG_HOME: path.join(root, 'config'),
    PLUGIN_DATA: path.join(root, 'plugin'), HOME: root, USERPROFILE: root };
  return { root, write, read, env };
}

test('startup loads rules with both storage directories and leaves legacy files untouched', t => {
  const f = fixture(t);
  f.write('.proofline/STATE.md', '.proofline/issues/PL-0001.json');
  f.write('.emeth/issues/notes.txt', 'current records');
  const result = spawnSync(process.execPath, [path.join(repo, 'hooks/run.js')], { cwd: f.root, env: f.env, encoding: 'utf8',
    input: JSON.stringify({ hook_event_name: 'SessionStart', source: 'startup', cwd: f.root, session_id: 'session' }) });
  assert.equal(result.status, 0, result.stderr);
  assert.match(JSON.parse(result.stdout).hookSpecificOutput.additionalContext, /# Rules/);
  assert.equal(f.read('.proofline/STATE.md'), '.proofline/issues/PL-0001.json');
  assert.equal(f.read('.emeth/issues/notes.txt'), 'current records');
  assert.equal(fs.existsSync(path.join(f.root, '.emeth/STATE.md')), false);
});

test('dashboard and document CLI read current records without migrating legacy projects', t => {
  for (const surface of ['dashboard', 'writer']) {
    const f = fixture(t);
    const metadata = { schema_version: 2, id: 'DESIGN-0001', title: 'Existing design', kind: 'feature', status: 'draft',
      revision: 1, supersedes: [], superseded_by: null, related_issues: [] };
    const content = `---\n${JSON.stringify(metadata, null, 2)}\n---\n\n# Existing design\n`;
    f.write('.emeth/designs/DESIGN-0001-example/DESIGN.md', content);
    f.write('.proofline/STATE.md', 'legacy records');
    if (surface === 'dashboard') {
      const { buildProjectIndex } = require('../plugins/emeth-discipline/dashboard/records/project-index');
      const index = buildProjectIndex({ id: '11111111-1111-4111-8111-111111111111', root: f.root,
        registered_at: '2026-09-01T00:00:00.000Z' }).publicIndex;
      assert.equal(index.designs[0].relative_path, '.emeth/designs/DESIGN-0001-example/DESIGN.md');
      assert.deepEqual(index.diagnostics, []);
    } else {
      const result = spawnSync(process.execPath, [path.join(repo, 'writers/document-writer.js'), 'read',
        '--project-root', f.root, '--id', 'DESIGN-0001'], { env: f.env, encoding: 'utf8', windowsHide: true });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /Existing design/);
    }
    assert.equal(f.read('.emeth/designs/DESIGN-0001-example/DESIGN.md'), content);
    assert.equal(f.read('.proofline/STATE.md'), 'legacy records');
    assert.equal(fs.existsSync(path.join(f.root, '.emeth/STATE.md')), false);
  }
});
