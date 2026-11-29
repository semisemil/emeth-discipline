'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { dataDir } = require('./host');
const { requestSourcePath, isGetItDoneSource } = require('./request-source');
const { composeEmethPrompt } = require('./rules-prompt');

const sessionKey = /^[a-zA-Z0-9_-]{1,128}$/;
const maxPrefixBytes = 256 * 1024;

function readInheritedRecords(input) {
  const { agent_id: agentId, session_id: parentId, turn_id: childTurn, transcript_path: transcript } = input;
  if (![agentId, parentId, childTurn].every(id => typeof id === 'string' && sessionKey.test(id))) return;
  if (typeof transcript !== 'string' || !path.isAbsolute(transcript)) return;
  const child = fs.realpathSync(transcript);
  const sessions = fs.realpathSync(path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'sessions'));
  const relative = path.relative(sessions, child);
  if (relative.startsWith('..' + path.sep) || relative === '..' || path.isAbsolute(relative)
      || !path.basename(child).endsWith(`-${agentId}.jsonl`)) return;

  const file = fs.openSync(child, 'r');
  const buffer = Buffer.alloc(maxPrefixBytes);
  let length;
  try { length = fs.readSync(file, buffer, 0, buffer.length, 0); }
  finally { fs.closeSync(file); }
  const rows = buffer.toString('utf8', 0, length).split('\n').slice(0, -1).map(line => JSON.parse(line));
  const meta = rows.find(row => row.type === 'session_meta' && row.payload?.id === agentId)?.payload;
  if (meta?.forked_from_id !== parentId || meta.parent_thread_id !== parentId) return;
  const childStart = rows.findIndex(row => row.type === 'turn_context' && row.payload?.turn_id === childTurn);
  if (childStart < 0) return;

  // The child's initial turn context is written after the inherited prefix.
  return rows.slice(0, childStart);
}

function confirmedLiteFork(input, options) {
  try {
    const inherited = readInheritedRecords(input);
    if (!inherited || inherited.some(row => row.type === 'compacted')) return false;
    const parentTurn = inherited.findLast(row => row.type === 'turn_context')?.payload?.turn_id;
    const source = requestSourcePath(dataDir(), input.session_id, parentTurn);
    if (!isGetItDoneSource(source)) return false;

    const visibleRules = inherited.filter(row => row.type === 'response_item' && row.payload?.role === 'developer')
      .flatMap(row => row.payload.content || [])
      .map(part => part.text)
      .findLast(text => typeof text === 'string' && /^(# Rules\r?\n|The active model changed\.)/.test(text));
    if (!visibleRules) return false;
    const expected = composeEmethPrompt({ ...options, audience: 'main' });
    return visibleRules === expected || visibleRules.startsWith(expected + '\n\n');
  } catch {
    return false;
  }
}

module.exports = { confirmedLiteFork };
