'use strict';

const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const host = require('./host');
const path = require('node:path');
const S = require('../skills/architecture-memory/scripts/storage.js');
const { workingProjectRoot } = require('./document-roots');
const { loadArchitecture } = require('../dashboard/architecture.js');

function readConnection(project) {
  try {
    const state = loadArchitecture({ root: fs.realpathSync(project) }, { allowDisabled: true });
    const root = path.relative(state.projectRoot, state.architectureRoot).split(path.sep).join('/') || '.';
    return { status: state.manifest.managed ? 'connected' : 'disabled', root,
      revision: state.manifest.git_checkpoint.revision };
  } catch (error) {
    if (error.code === 'architecture-not-found') return { status: 'not-connected' };
    if (['memory-applying', 'memory-record-pending', 'memory-state-invalid'].includes(error.code)) return { status: 'unavailable' };
    return { status: 'failed', error: { code: error.code || 'memory-status-failed', message: error.message } };
  }
}
function connectionStatus(project) {
  const { revision, ...status } = readConnection(project);
  return status;
}
function notice(input, options = {}) {
  const pluginRoot = options.pluginRoot || path.resolve(__dirname, '..');
  const project = workingProjectRoot(typeof input.cwd === 'string' ? input.cwd : process.cwd());
  const linked = readConnection(project);
  if (linked.status === 'failed') throw Object.assign(new Error(linked.error.message), { code: linked.error.code });
  const active = linked.status === 'connected';
  const skill = path.join(pluginRoot, 'skills', 'architecture-memory', 'SKILL.md');
  const fingerprint = active && fs.existsSync(skill) ? S.hash(`${project}\0${linked.root}\0${skill}`) : 'inactive';
  const identity = input.agent_id || input.session_id || input.thread_id;
  if (!identity) return ''; // Without identity, per-turn repetition cannot be bounded reliably.
  const data = options.dataRoot || host.dataDir({ temporaryFallback: true });
  const cache = path.join(data, 'architecture-notices', `${S.hash(`${identity}\0${project}`)}.json`);
  const previous = S.jsonFile(cache, 4096);
  const reset = input.hook_event_name === 'SessionStart' && ['startup', 'clear', 'compact'].includes(input.source);
  if (!reset && previous?.fingerprint === fingerprint) return '';
  if (fingerprint === 'inactive' && !previous) return '';
  S.saveJson(cache, { fingerprint });
  if (fingerprint === 'inactive') return 'Project architecture document connection is unavailable or disabled.';
  const connected = `Project architecture documents are connected at ${JSON.stringify(linked.root)} via its managed manifest.`;
  const cli = JSON.stringify(path.join(path.dirname(skill), 'scripts', 'memory.js').split(path.sep).join('/'));
  const projectArg = JSON.stringify(project.split(path.sep).join('/'));
  const retrieval = JSON.stringify(path.join(path.dirname(skill), "references", "retrieval.md").split(path.sep).join("/"));
  const guidance = `For read-only project context, start the lookup directly from this notice: node ${cli} lookup --project-root ${projectArg} --topic "<subject>". Repeat --topic for independent subjects in the same command. Use --history for past decisions or missing rationale. Reuse sufficient evidence. For an overview of project practices, use the retrieved evidence to cover standards for the work itself as well as the process used to produce it. Include applicable standards even when the project records them under a separate subject. Apply recorded withdrawals and accepted conditional decisions when their triggers are established. Verify implementation when the question depends on what is in use. Batch any independently needed exact source reads with the lookup. If a gap, conflict, or verification need remains, use the appropriate source. For incomplete or ambiguous retrieval, see ${retrieval}. For recording, use the Architecture Memory skill.`;
  const behind = commitsBehind(project, linked.revision);
  const checkpoint = behind ? ` Its Git checkpoint is ${behind} ${behind === 1 ? 'commit' : 'commits'} behind HEAD; suggest architecture-memory-update when this affects the task.` : '';
  return `${connected}${checkpoint}\n${guidance}`;
}
// Only a recorded checkpoint is measured; a minimal Memory has none until its first update.
function commitsBehind(project, revision) {
  if (!revision) return 0;
  const result = spawnSync('git', ['-C', project, 'rev-list', '--count', `${revision}..HEAD`],
    { encoding: 'utf8', timeout: 3000, windowsHide: true });
  return result.status === 0 ? Number(result.stdout.trim()) || 0 : 0;
}
module.exports = { notice, connectionStatus };
