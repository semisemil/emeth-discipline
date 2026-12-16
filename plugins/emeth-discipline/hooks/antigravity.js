#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const host = require('../lib/host');
const { logDiagnostic } = require('../lib/rules-state');
const { withFileLockAsync } = require('../lib/file-lock');
const { hash, jsonFile, saveJson } = require('../skills/architecture-memory/scripts/storage');
const { run } = require('./run');

function transcriptTurn(input) {
  if (input.transcriptPath) {
    try {
      const rows = fs.readFileSync(input.transcriptPath, 'utf8').split(/\r?\n/);
      for (let index = rows.length - 1; index >= 0; index--) {
        let row;
        try { row = JSON.parse(rows[index]); } catch { continue; }
        if (row?.type === 'USER_INPUT' && Number.isSafeInteger(row.step_index) && row.step_index >= 0) {
          return `step-${row.step_index}`;
        }
      }
    } catch (error) {
      logDiagnostic({ hook: 'antigravity-transcript', event: input.hookEventName, error });
    }
  }
}

async function dispatch(input) {
  const subagent = Boolean(input.rootConversationId && input.conversationId && input.rootConversationId !== input.conversationId);
  const translated = { cwd: input.cwd, model: input.modelName, session_id: input.conversationId };
  if (input.hookEventName === 'SessionStart') {
    if (subagent) {
      Object.assign(translated, { hook_event_name: 'SubagentStart', session_id: input.rootConversationId, agent_id: input.conversationId });
    } else {
      Object.assign(translated, { hook_event_name: 'SessionStart', source: 'startup', session_source: input.source });
    }
    return run(translated);
  }
  if (input.hookEventName === 'PreInvocation' && !subagent && input.invocationNum === 0
    && typeof input.lastUserInput === 'string' && input.lastUserInput.trim() && input.conversationId) {
    const statePath = path.join(host.dataDir({ temporaryFallback: true }), 'antigravity-turns', `${hash(input.conversationId)}.json`);
    fs.mkdirSync(path.dirname(statePath), { recursive: true });
    return withFileLockAsync(statePath + '.lock', async () => {
      const previous = jsonFile(statePath, 4096);
      const promptHash = hash(input.lastUserInput);
      // Without a transcript, identical consecutive prompts cannot be distinguished from reactive wakeups.
      const fallback = previous?.promptHash === promptHash ? previous.turnId
        : `prompt-${hash(`${previous?.turnId || ''}\0${promptHash}`)}`;
      const turnId = transcriptTurn(input) || fallback;
      if (previous?.turnId === turnId) return {};
      Object.assign(translated, { hook_event_name: 'UserPromptSubmit', turn_id: turnId, prompt_id: turnId, prompt: input.lastUserInput });
      const response = await run(translated);
      saveJson(statePath, { turnId, promptHash });
      return response;
    }, { code: 'antigravity-turn-locked', message: 'Another hook is processing this conversation turn.' });
  }
  return {};
}

async function main() {
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Expected a hook event object.');
  process.env.ANTIGRAVITY_AGENT = '1';
  const response = await dispatch(input);
  const context = response.hookSpecificOutput?.additionalContext;
  return context ? { injectSteps: [{ systemMessage: { systemMessage: context } }] } : {};
}

main().then(response => process.stdout.write(JSON.stringify(response))).catch(error => {
  process.stderr.write(`Emeth Discipline Antigravity hook failed: ${error.message}\n`);
  process.exitCode = 1;
});
