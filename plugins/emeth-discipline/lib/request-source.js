'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const host = require('./host');
const { logDiagnostic } = require('./rules-state');

const getItDoneInvocation = '/emeth-discipline:get-it-done';
const requestKey = /^[a-zA-Z0-9_-]{1,128}$/;

function skillInvocation(prompt) {
  return prompt.trimStart().split(/\s/, 1)[0].replace(/^\$/, '/');
}

function requestSourcePath(data, sessionId, turnId) {
  if (!data || ![sessionId, turnId].every(id => typeof id === 'string' && requestKey.test(id))) return;
  return path.resolve(data, 'request-sources', sessionId, turnId, 'input.md');
}

function isGetItDoneSource(file) {
  return !!file && fs.existsSync(file) && skillInvocation(fs.readFileSync(file, 'utf8')) === getItDoneInvocation;
}

function capture(data, input) {
  const file = requestSourcePath(data, input.session_id, input.turn_id);
  if (!file) throw new Error('Invalid request source identity');
  if (typeof input.prompt !== 'string' || typeof input.cwd !== 'string' || !path.isAbsolute(input.cwd)) throw new Error('Request text and absolute working directory are required');
  const folder = path.dirname(file);
  const bytes = Buffer.from(input.prompt, 'utf8');
  const receipt = { source: 'UserPromptSubmit', session_id: input.session_id, turn_id: input.turn_id, cwd: input.cwd, path: file, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length };
  const metadata = path.join(folder, 'source.json');
  const serialized = JSON.stringify(receipt);
  if (fs.existsSync(metadata) && JSON.stringify(JSON.parse(fs.readFileSync(metadata, 'utf8'))) !== serialized) throw new Error('Request source identity already belongs to different input');
  fs.mkdirSync(folder, { recursive: true });
  try { fs.writeFileSync(receipt.path, bytes, { flag: 'wx' }); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    if (!fs.readFileSync(receipt.path).equals(bytes)) throw new Error('Request source identity already belongs to different content');
  }
  try { fs.writeFileSync(metadata, serialized, { flag: 'wx' }); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    if (JSON.stringify(JSON.parse(fs.readFileSync(metadata, 'utf8'))) !== serialized) throw new Error('Request source receipt changed');
  }
  return receipt;
}

function notice(input) {
  if (input.hook_event_name !== 'UserPromptSubmit' || typeof input.prompt !== 'string') return '';
  const invocation = skillInvocation(input.prompt);
  if (![getItDoneInvocation, '/emeth-discipline:get-it-done-legacy', '/emeth-discipline:development-design', '/emeth-discipline:start-implementation'].includes(invocation)) return '';
  // Claude Code identifies each user prompt by prompt_id instead of turn_id.
  const turnId = host.name() === 'codex' ? input.turn_id : input.prompt_id;
  const data = host.dataDir();
  if (!data || !input.session_id || !turnId) return '';
  try {
    const source = capture(data, { ...input, turn_id: turnId });
    return `Current request source: ${source.path}`;
  } catch (error) {
    logDiagnostic({ hook: 'request-source', event: input.hook_event_name, error });
    return '';
  }
}

module.exports = { notice, requestSourcePath, isGetItDoneSource };
