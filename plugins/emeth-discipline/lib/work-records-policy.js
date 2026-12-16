'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { isIssueFileName } = require('../skills/issue-ledger/lib/issue-model');
const { workingProjectRoot } = require('./document-roots');
const { isEnabled } = require('./settings');

// A project's .emeth/work-records.json takes priority over the global setting.
function readProjectSettings(file) {
  try {
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.size > 16384) throw new Error(`Invalid automatic work-record settings: ${file}`);
    const value = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!value || Array.isArray(value) || value.schema_version !== 1 || typeof value.enabled !== 'boolean'
        || Object.keys(value).some(key => !['schema_version', 'enabled'].includes(key))) {
      throw new Error(`Invalid automatic work-record settings: ${file}`);
    }
    return value;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return null;
  }
}

function policyFor(cwd, { globalEnabled } = {}) {
  const root = workingProjectRoot(cwd);
  const directory = path.join(root, '.emeth');
  const local = readProjectSettings(path.join(directory, 'work-records.json'));
  let records = fs.existsSync(directory);
  if (records && !local && fs.existsSync(path.join(directory, 'architecture.md'))) {
    // Only a plain preferences file can rule out a record store.
    try {
      if (fs.lstatSync(directory).isDirectory()) {
        const entries = fs.readdirSync(directory, { withFileTypes: true });
        records = entries.length !== 1 || entries[0].name !== 'architecture.md' || !entries[0].isFile();
      }
    } catch {
      records = true;
    }
  }
  return {
    root,
    enabled: local?.enabled ?? globalEnabled ?? isEnabled('work-records'),
    override: local?.enabled ?? null,
    records,
  };
}

function notice(cwd) {
  try {
    const policy = policyFor(cwd);
    if (!policy.enabled) return '';
    const guidance = 'Project automatic work records: enabled\n'
      + 'During discussion or implementation, track recurring or unresolved user problems, work needing follow-up and durable out-of-scope findings as Issues. Track recurrences even if fixed immediately; skip isolated quick corrections unless requested.\n'
      + 'Create, reopen or update the matching Issue even without code edits. For Issue-only work, use the command below with --records issues and omit --query and --code-context.\n';
    if (require('./host').name() === 'codex') {
      const { commandQuoter, displayPath } = require('./host');
      const quote = commandQuoter();
      const cli = displayPath(path.resolve(__dirname, '../writers/document-writer.js'));
      return guidance
        + 'Before edits, use this for the first source search with an identifier named in the task:\n'
        + `node ${quote(cli)} context --records both --project-root ${quote(displayPath(policy.root))} --query '<identifier>' --code-context 8 --format codex-text\n`
        + 'Read the output directly: rg, inventory, Git status and the save API. Reuse full files; read missing/truncated sources normally. Explicit scope wins. Find an identifier in code only when none is named.';
    }
    const issues = path.join(policy.root, '.emeth', 'issues');
    let state = 'unavailable';
    try {
      state = fs.readdirSync(issues).some(isIssueFileName) ? 'present' : 'empty';
    } catch (error) {
      if (error.code === 'ENOENT') state = 'absent';
    }
    const cli = path.resolve(__dirname, '../writers/document-writer.js');
    return guidance
      + `Issue store: ${state}\n`
      + `Work-record entry; before edits run: node "${cli}" context --records both --project-root "${policy.root}" --query "<identifier>"\n`
      + 'Returns policy/save API. Known identifier: group source/config, guidance and context in the first read. JSON; literal OR; --code-context 8; --file PATH; --records issues|designs.';
  } catch (error) {
    process.stderr.write(`Automatic work records disabled: ${error.message}\n`);
    return '';
  }
}

module.exports = { policyFor, notice };
