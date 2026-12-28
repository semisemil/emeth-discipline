'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const { hostIndependentEnv } = require('./helpers/host-environment');
const { ProjectIndexService } = require('../plugins/emeth-discipline/dashboard/records/project-index.js');
const { nextDocumentId, DOCUMENT_SKILLS } = require('../plugins/emeth-discipline/lib/document-number.js');
const repo = path.resolve(__dirname, '../plugins/emeth-discipline');
const projectId = '11111111-1111-4111-8111-111111111111';

function fixture(t, config) {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'emeth-document-roots-'));
  const project = path.join(temporary, 'code');
  const vault = path.join(temporary, 'vault', 'Example');
  fs.mkdirSync(path.join(project, '.emeth'), { recursive: true });
  const write = (file, content) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, content); };
  write(path.join(project, '.emeth/documents.json'), JSON.stringify({ schema_version: 1, ...(config ? config(vault) : { root: vault }) }));
  const env = { ...hostIndependentEnv(), APPDATA: path.join(temporary, 'config'), XDG_CONFIG_HOME: path.join(temporary, 'config'),
    PLUGIN_ROOT: repo, PLUGIN_DATA: path.join(temporary, 'plugin-data') };
  t.after(() => { assert.equal(path.dirname(temporary), os.tmpdir()); fs.rmSync(temporary, { recursive: true, force: true }); });
  const cli = (file, args, input) => spawnSync(process.execPath, [path.join(repo, file), ...args], { input, env, encoding: 'utf8', windowsHide: true });
  const writer = (command, args = [], input) => {
    const result = cli('writers/document-writer.js', [command, '--project-root', project, ...args], input);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };
  const projectRecord = { id: projectId, root: project };
  return { temporary, project, vault, env, write, cli, writer, projectRecord };
}

test('one external root owns Design creation, reads, revisions, status, numbering and dashboard detail', t => {
  const f = fixture(t);
  const created = f.writer('create', ['--title', 'Example', '--slug', 'example', '--status', 'ready', '--input-format', 'documents'],
    JSON.stringify({ body: '# Overview\n\n[Contract](contract.md)', documents: [{ path: 'contract.md', body: '# Contract\n\nReturn the request ID.' }] }));
  const directory = path.join(f.vault, 'designs', 'DESIGN-0001-example');
  assert.equal(created.write.absolute_path, path.join(directory, 'DESIGN.md'));
  assert.equal(created.memory.status, 'created');
  assert.equal(fs.existsSync(path.join(f.project, '.emeth/designs')), false);
  assert.equal(fs.existsSync(path.join(f.project, 'docs/architecture')), false);
  const overview = fs.readFileSync(path.join(directory, 'DESIGN.md'), 'utf8');
  const read = f.writer('read', ['--id', 'DESIGN-0001', '--document', 'contract.md', '--section', 'Contract']);
  assert.equal(read.absolute_path, path.join(directory, 'contract.md'));
  assert.equal(read.text, '# Contract\n\nReturn the request ID.');
  f.writer('patch', ['--id', 'DESIGN-0001', '--change-kind', 'major'], JSON.stringify({ documents: [{ path: 'contract.md', edits: [{ old: 'request ID', new: 'receipt ID' }] }] }));
  assert.equal(fs.readFileSync(path.join(directory, 'revisions/REV-1/DESIGN.md'), 'utf8'), overview);
  assert.equal(fs.readFileSync(path.join(directory, 'revisions/REV-1/contract.md'), 'utf8'), '# Contract\n\nReturn the request ID.');
  const status = f.writer('status', ['--id', 'DESIGN-0001', '--status', 'completed']);
  assert.equal(status.document_status, 'completed');
  assert.equal(status.write.revision, 2);
  assert.equal(fs.readFileSync(path.join(directory, 'contract.md'), 'utf8'), '# Contract\n\nReturn the receipt ID.');
  f.writer('status', ['--id', 'DESIGN-0001', '--status', 'ready']);
  const contract = f.cli('dashboard/records/development-contracts.js', ['--project-root', f.project, '--id', 'DESIGN-0001']);
  assert.equal(contract.status, 0, contract.stderr);
  assert.equal(JSON.parse(contract.stdout).documents[0].body, '# Contract\n\nReturn the receipt ID.');
  assert.equal(nextDocumentId(f.project, DOCUMENT_SKILLS['/emeth-discipline:design']), 'DESIGN-0002');
  const subdirectory = path.join(f.project, 'src');
  fs.mkdirSync(subdirectory);
  const hook = f.cli('hooks/run.js', [], JSON.stringify({ cwd: subdirectory, hook_event_name: 'UserPromptSubmit',
    session_id: 'design-number', turn_id: 'first', prompt: '/emeth-discipline:design' }));
  assert.equal(hook.status, 0, hook.stderr);
  assert.match(JSON.parse(hook.stdout).hookSpecificOutput.additionalContext, /Next design number: DESIGN-0002/);
  const registryPath = path.join(f.temporary, 'projects.json');
  f.write(registryPath, JSON.stringify({ schema_version: 1, projects: [{ ...f.projectRecord, registered_at: '2026-10-12T00:00:00.000Z' }] }));
  const service = new ProjectIndexService({ registryOptions: { registryPath } });
  t.after(() => service.close());
  assert.equal(service.getIndex(projectId).designs[0].revision, 2);
  assert.match(service.getDocument(projectId, 'design', 'DESIGN-0001').body, /Overview/);
});

test('invalid settings and another project ownership fail without writing the default paths', t => {
  const f = fixture(t);
  f.writer('create', ['--title', 'Example', '--slug', 'example'], '# Example');
  const other = path.join(f.temporary, 'other-code');
  f.write(path.join(other, '.emeth/documents.json'), JSON.stringify({ schema_version: 1, root: f.vault }));
  const result = f.cli('writers/document-writer.js', ['create', '--project-root', other, '--title', 'Other', '--slug', 'other'], '# Other');
  assert.equal(result.status, 1);
  assert.equal(JSON.parse(result.stderr).error.code, 'document-project-mismatch');
  f.write(path.join(f.project, '.emeth/documents.json'), '{broken');
  const invalid = f.cli('writers/document-writer.js', ['create', '--project-root', f.project, '--title', 'Other', '--slug', 'other'], '# Other');
  assert.equal(invalid.status, 1);
  assert.equal(JSON.parse(invalid.stderr).error.code, 'document-roots-invalid');
  assert.equal(fs.existsSync(path.join(f.project, '.emeth/designs')), false);
  assert.equal(fs.existsSync(path.join(other, '.emeth/designs')), false);
});
