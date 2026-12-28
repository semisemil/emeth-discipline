#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { logDiagnostic } = require('../lib/rules-state');

async function run(input) {
  const event = input.hook_event_name;
  if (!['SessionStart', 'SubagentStart', 'UserPromptSubmit'].includes(event)) return {};
  const contexts = [];
  const response = {};
  let rules, failure;

  try {
    const runtime = require('../lib/rules-runtime');
    rules = event !== 'UserPromptSubmit' ? runtime.load(input) : runtime.reload(input);
    if (rules) contexts.push(rules);
  } catch (error) {
    logDiagnostic({
      hook: 'load-emeth',
      event, error, pluginRoot: path.resolve(__dirname, '..'),
      skillPath: error.emethFilePath, filePath: error.emethFilePath,
    });
    failure = error;
  }

  if (event === 'SessionStart' && rules) {
    try {
      if (fs.existsSync(require('../lib/setup/contracts').setupPaths().state)) {
        const { notice } = require('../lib/setup/refresh').refresh(input);
        if (notice) contexts.push(notice);
      }
    } catch {
      // Setup state is optional. Rules delivery must remain independent.
    }
  }
  if (event === 'UserPromptSubmit') {
    try {
      const dashboard = require('../dashboard/inbox').notice(input);
      if (dashboard) contexts.push(dashboard);
    } catch (error) {
      process.stderr.write(`Dashboard unavailable: ${error.message}\n`);
    }
    const context = require('../lib/document-number').notice(input);
    if (context) contexts.push(context);
    const source = require('../lib/request-source').notice(input);
    if (source) contexts.push(source);
  }
  try {
    const context = require('../lib/architecture-memory').notice(input);
    if (context) contexts.push(context);
  } catch (error) {
    process.stderr.write(`Architecture memory connection unavailable: ${error.code || error.message}\n`);
  }
  if (failure) {
    if (!contexts.length) throw failure;
    const message = `Emeth Discipline prompt unavailable: ${failure.message}`;
    response.systemMessage = message;
    process.stderr.write(`${message}\n`);
  }
  if (contexts.length) {
    response.hookSpecificOutput = { hookEventName: event, additionalContext: contexts.join('\n\n') };
  }
  return response;
}

async function main() {
  // Only Codex and Claude launch run.js directly. Antigravity calls run() from its own entrypoint.
  require('../lib/host').bindDirectHook(process.argv.slice(2));
  const raw = fs.readFileSync(0, 'utf8');
  const input = raw.trim() ? JSON.parse(raw) : {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Expected a hook event object.');
  const response = await run(input);
  if (Object.keys(response).length) process.stdout.write(JSON.stringify(response));
}

if (require.main === module) {
  main().catch((error) => {
    process.stderr.write(`Emeth Discipline hook failed: ${error.message}\n`);
    process.exitCode = 1;
  });
}

module.exports = { run };
