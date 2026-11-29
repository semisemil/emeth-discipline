'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { dataDir, name } = require('../lib/host');
const { requestSourcePath, isGetItDoneSource } = require('../lib/request-source');

const sessionKey = /^[a-zA-Z0-9_-]{1,128}$/;
const testAuthorName = 'lite_test_author';
const testAuthorPath = '/root/' + testAuthorName;

function sessionTranscript(file) {
  if (typeof file !== 'string' || !path.isAbsolute(file)) return;
  const sessions = fs.realpathSync(path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'sessions'));
  const transcript = fs.realpathSync(file);
  const relative = path.relative(sessions, transcript);
  if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) return;
  return transcript;
}

function testAuthorIdentity(file, sessionId) {
  const header = Buffer.alloc(64 * 1024);
  const count = fs.readSync(file, header, 0, header.length, 0);
  const end = header.indexOf(10);
  if (end < 0 || end >= count) return;
  const first = JSON.parse(header.toString('utf8', 0, end));
  const { id, parent_thread_id: parent, agent_path: agentPath } = first.payload || {};
  if (first.type !== 'session_meta' || agentPath !== testAuthorPath || !sessionKey.test(id || '') || !sessionKey.test(parent || '')) return;
  if (id !== sessionId && parent !== sessionId) return;
  return { id, parent };
}

function currentUsage(file, threadId, turnId) {
  const size = fs.fstatSync(file).size;
  const capacity = Math.min(size, 1024 * 1024);
  const buffer = Buffer.alloc(capacity);
  const start = size - capacity;
  const read = fs.readSync(file, buffer, 0, capacity, start);
  const lines = buffer.toString('utf8', 0, read).split('\n');
  if (start) lines.shift();
  lines.pop();
  for (const line of lines.reverse()) {
    if (!line.includes('"type":"token_usage_record"')) continue;
    const entry = JSON.parse(line);
    const usage = entry.payload;
    if (entry.type === 'token_usage_record' && usage.thread_id === threadId && usage.turn_id === turnId) return usage;
  }
}

function pendingNotice(source, agentId) {
  if (!source) return;
  const filename = agentId === undefined ? 'lite-budget-notice.json' : 'lite-test-author-budget-' + agentId + '.json';
  const marker = path.join(path.dirname(source), filename);
  if (!fs.existsSync(marker)) return marker;
}

function pendingGetItDoneNotice(source, agentId) {
  const marker = pendingNotice(source, agentId);
  if (marker && isGetItDoneSource(source)) return marker;
}

function noticeFor(marker, output, limit, notice) {
  if (!Number.isSafeInteger(output) || output < limit) return;
  fs.writeFileSync(marker, JSON.stringify({ output_tokens: output }), { flag: 'wx' });
  return {
    hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: notice },
  };
}

function testAuthorNotice(file, transcript, data, sessionId, turnId) {
  const role = testAuthorIdentity(file, sessionId);
  if (!role || !path.basename(transcript).endsWith('-' + role.id + '.jsonl')) return;
  const usage = currentUsage(file, role.id, turnId);
  if (usage?.session_id !== role.parent || !sessionKey.test(usage?.root_turn_id || '')) return;
  const source = requestSourcePath(data, role.parent, usage.root_turn_id);
  const marker = pendingGetItDoneNotice(source, role.id);
  if (!marker) return;
  return testAuthorNoticeFor(marker, usage.thread_token_usage?.output_tokens ?? usage.turn_token_usage?.output_tokens);
}

function testAuthorNoticeFor(marker, output) {
  return noticeFor(marker, output, 1_000,
    `This test assignment has generated ${output} tokens. Finish the executable test and hand off its path, run command and result or prerequisite. Add a case only for a required independent observation the current test and existing checks do not cover.`);
}

function coordinatorNotice(marker, output) {
  return noticeFor(marker, output, 3_000,
    `This coordinator turn has generated ${output} tokens. Reuse completed work and evidence. Group the remaining changes and checks needed for the requested deliverable and its verification.`);
}

function budgetNotice(input) {
  const { session_id: sessionId, turn_id: turnId, transcript_path: transcriptPath } = input;
  if (input.hook_event_name !== 'PostToolUse' || !sessionKey.test(sessionId || '') || !sessionKey.test(turnId || '')) return;
  const data = dataDir();
  if (!data) return;
  const source = requestSourcePath(data, sessionId, turnId);
  const isCoordinator = isGetItDoneSource(source);
  const marker = isCoordinator ? pendingNotice(source) : undefined;
  if (isCoordinator && !marker) return;
  const transcript = sessionTranscript(transcriptPath);
  if (!transcript) return;
  const file = fs.openSync(transcript, 'r');
  try {
    if (!isCoordinator) return testAuthorNotice(file, transcript, data, sessionId, turnId);
    if (!path.basename(transcript).endsWith('-' + sessionId + '.jsonl')) return;
    const usage = currentUsage(file, sessionId, turnId);
    return coordinatorNotice(marker, usage?.turn_token_usage?.output_tokens);
  } finally {
    fs.closeSync(file);
  }
}

// Claude Code transcripts record usage on each assistant message, and one message can span several rows.
function claudeOutputByPrompt(transcript) {
  const messages = new Map();
  let prompt;
  let root;
  for (const line of fs.readFileSync(transcript, 'utf8').split('\n').slice(0, -1)) {
    if (!line.includes('"promptId"') && !line.includes('"type":"assistant"')) continue;
    const row = JSON.parse(line);
    if (typeof row.promptId === 'string') { prompt = row.promptId; root ??= prompt; }
    const tokens = row.message?.usage?.output_tokens;
    if (row.type === 'assistant' && prompt && Number.isSafeInteger(tokens)) messages.set(row.message.id, { prompt, tokens });
  }
  const output = new Map();
  for (const { prompt, tokens } of messages.values()) output.set(prompt, (output.get(prompt) || 0) + tokens);
  return { root, output };
}

function claudeBudgetNotice(input) {
  const { session_id: sessionId, prompt_id: promptId, agent_id: agentId, transcript_path: transcriptPath } = input;
  if (input.hook_event_name !== 'PostToolUse' || !sessionKey.test(sessionId || '') || typeof transcriptPath !== 'string') return;
  const data = dataDir();
  const projects = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects');
  if (!data || !path.isAbsolute(transcriptPath) || !fs.existsSync(projects)) return;
  const transcript = fs.realpathSync(transcriptPath);
  const relative = path.relative(fs.realpathSync(projects), transcript);
  if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)
      || path.basename(transcript) !== sessionId + '.jsonl') return;
  if (agentId === undefined) {
    const marker = pendingGetItDoneNotice(requestSourcePath(data, sessionId, promptId));
    if (!marker) return;
    return coordinatorNotice(marker, claudeOutputByPrompt(transcript).output.get(promptId));
  }

  if (!sessionKey.test(agentId)) return;
  const agentFile = path.join(path.dirname(transcript), sessionId, 'subagents', agentId.startsWith('agent-') ? agentId : 'agent-' + agentId);
  // Claude Code stores the Agent tool call's description beside the subagent transcript.
  if (JSON.parse(fs.readFileSync(agentFile + '.meta.json', 'utf8')).description !== testAuthorName) return;
  // The test author's transcript starts in the coordinator prompt that dispatched it.
  const { root, output } = claudeOutputByPrompt(agentFile + '.jsonl');
  const marker = pendingGetItDoneNotice(requestSourcePath(data, sessionId, root), agentId);
  if (!marker) return;
  return testAuthorNoticeFor(marker, [...output.values()].reduce((sum, tokens) => sum + tokens, 0));
}

try {
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  const result = name() === 'codex' ? budgetNotice(input) : claudeBudgetNotice(input);
  if (result) process.stdout.write(JSON.stringify(result));
} catch {
  // A missing or unavailable usage record leaves workflow execution unaffected.
}
