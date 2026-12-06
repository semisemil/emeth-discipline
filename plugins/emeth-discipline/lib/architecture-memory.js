'use strict';

const fs = require('node:fs');
const host = require('./host');
const path = require('node:path');
const S = require('../skills/architecture-memory/scripts/storage.js');
const { sourceChanges } = require('../skills/architecture-memory/scripts/git-sources.js');
const { workingProjectRoot } = require('./document-roots');
const { loadArchitecture } = require('../dashboard/architecture.js');

function readConnection(project, { allowUnpublished = false } = {}) {
  try {
    const state = loadArchitecture({ root: fs.realpathSync(project) }, { allowDisabled: true, allowUnpublished });
    const root = path.relative(state.projectRoot, state.architectureRoot).split(path.sep).join('/') || '.';
    return { status: state.manifest.managed ? 'connected' : 'disabled', root,
      revision: state.manifest.git_checkpoint.revision };
  } catch (error) {
    if (error.code === 'architecture-not-found') return { status: 'not-connected' };
    if (['memory-applying', 'memory-record-pending', 'memory-state-invalid'].includes(error.code)) return { status: 'unavailable' };
    return { status: 'failed', error: { code: error.code || 'memory-status-failed', message: error.message } };
  }
}
function connectionStatus(project, options) {
  const { revision, ...status } = readConnection(project, options);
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
  const checkpoint = checkpointNotice(project, linked);
  return `${connected}${checkpoint}\n${guidance}`;
}
function checkpointNotice(project, linked) {
  try {
    const changes = sourceChanges(project, linked.revision, 'HEAD', linked.root, { timeout: 3000 });
    return changes?.length ? ' There are project changes to review since its Git checkpoint. Suggest reconciling the documents through architecture-memory-manage when this affects the task.' : '';
  } catch {
    return '';
  }
}
module.exports = { notice, connectionStatus };
