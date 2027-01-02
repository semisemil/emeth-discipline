const fs = require('node:fs');
const path = require('node:path');

const RETRYABLE_CODES = new Set(['EACCES', 'EBUSY', 'ENOENT', 'EPERM']);
const RETRY_DELAYS_MS = [50, 150];

function readFileWithRetry(filePath) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return fs.readFileSync(filePath, 'utf8');
    } catch (error) {
      if (!RETRYABLE_CODES.has(error.code) || attempt >= RETRY_DELAYS_MS.length) {
        error.emethFilePath = filePath;
        throw error;
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, RETRY_DELAYS_MS[attempt]);
    }
  }
}

function removeFrontmatter(content) {
  return content
    .replace(/^\uFEFF/, '')
    .replace(/^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/, '')
    .replace(/^\r?\n/, '');
}

function parseScalar(raw) {
  const value = raw.trim();
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) {
    try { return JSON.parse(value); } catch { return value.slice(1, -1); }
  }
  if (value.startsWith("'") && value.endsWith("'") && value.length >= 2) {
    return value.slice(1, -1).replace(/''/g, "'");
  }
  return value;
}

function parseSkillFrontmatter(content) {
  const match = content.replace(/^\uFEFF/, '').match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (!match) return null;
  const fields = {};
  const lines = match[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const entry = /^([A-Za-z0-9_-]+):[ \t]*(.*)$/.exec(lines[i]);
    if (!entry) continue;
    const [, key, rest] = entry;
    if (/^[|>][+-]?$/.test(rest.trim())) {
      const block = [];
      while (i + 1 < lines.length && /^[ \t]+\S/.test(lines[i + 1])) {
        block.push(lines[++i].trim());
      }
      fields[key] = block.join(' ').trim();
    } else {
      fields[key] = parseScalar(rest);
    }
  }
  return fields;
}

function publicSkills(pluginRoot) {
  const skillsDir = path.join(pluginRoot, 'skills');
  if (!fs.existsSync(skillsDir)) return [];
  const entries = fs.readdirSync(skillsDir, { withFileTypes: true });
  const skills = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const skillFile = path.join(skillsDir, entry.name, 'SKILL.md');
    if (!fs.existsSync(skillFile)) continue;
    const meta = parseSkillFrontmatter(readFileWithRetry(skillFile));
    if (!meta || meta['user-invocable'] === false) continue;
    if (typeof meta.name !== 'string' || !meta.name || typeof meta.description !== 'string' || !meta.description) continue;
    skills.push(meta);
  }
  return skills.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

const UNLISTED_EXPLICIT_SKILLS = new Set(['settings', 'setup']);

function explicitOnly(skills) {
  return skills.filter(meta => meta['disable-model-invocation'] === true && !UNLISTED_EXPLICIT_SKILLS.has(meta.name))
    .map(({ name, description }) => ({ name, description }));
}

function listExplicitOnlySkills(pluginRoot) {
  return explicitOnly(publicSkills(pluginRoot));
}

function formatExplicitOnlySkills(skills) {
  return explicitOnly(skills)
    .map(({ name, description }) => `- \`${name}\`: ${description}`)
    .join('\n');
}

// Reference paths share one absolute root, so the prompt defines it once after the title.
function resolveReferences(content, skillPath) {
  let referenced = false;
  const resolved = content.replace(/`references\/([^`]+)`/g, (_match, reference) => {
    referenced = true;
    return `\`<rules-refs>/${reference}\``;
  });
  if (!referenced) return resolved;
  const root = path.join(path.dirname(skillPath), 'references');
  return resolved.replace(/^# [^\r\n]*\r?\n/, title => `${title}\n\`<rules-refs>\` = \`${root}\`.\n`);
}

function invalidPrompt(message, code, filePath) {
  const error = new Error(message);
  error.code = code;
  error.emethFilePath = filePath;
  return error;
}

// Direct readers follow this line's links; the hook inlines the running host's rules in its place.
const HOST_RULES = /^Apply the rules for the host running this conversation: [^\r\n]*/m;
// Subagents report to their caller, so user-facing presentation rules stay in the main conversation.
const AUDIENCE_BLOCK = /<!-- (main|subagent)-only -->\r?\n([\s\S]*?)<!-- \/\1-only -->\r?\n?/g;
// Record rules have nothing to exclude or authorize in projects without record roots or automatic records.
const RECORDS_BLOCK = /<!-- records-only -->\r?\n([\s\S]*?)<!-- \/records-only -->\r?\n?/g;
const HOST_FILES = Object.freeze({ codex: 'codex.md', claude: 'claude-code.md', antigravity: 'antigravity.md' });
function rulesFile(host, model) {
  if (host === 'codex' && typeof model === 'string') {
    const id = model.trim();
    if (/^gpt-6\.3-astra(?:-|$)/.test(id)) return 'codex-gpt-6.3-astra.md';
    if (/^gpt-6\.2(?:-|$)/.test(id)) return 'codex-gpt-6.2.md';
  }
  return HOST_FILES[host];
}

function composeEmethPrompt(options = {}) {
  const pluginRoot = options.pluginRoot || path.resolve(__dirname, '..');
  const host = options.host || 'codex';
  const skillPath = path.join(pluginRoot, 'skills', 'rules', 'SKILL.md');
  const hostPath = path.join(pluginRoot, 'skills', 'rules', rulesFile(host, options.model));
  const shared = removeFrontmatter(readFileWithRetry(skillPath)).replace(
    /<!-- claude-only -->\r?\n([\s\S]*?)<!-- \/claude-only -->\r?\n?/g,
    (_match, content) => host === 'claude' ? content : '',
  ).replace(/<!-- direct-readers -->\r?\n[\s\S]*?<!-- \/direct-readers -->\r?\n?/g, '')
    .replace(RECORDS_BLOCK, (_match, content) => options.records === false ? '' : content);
  if (shared.split(new RegExp(HOST_RULES.source, 'gm')).length !== 2) {
    throw invalidPrompt('Emeth Discipline host-rules line must appear exactly once.', 'INVALID_HOST_SLOT', skillPath);
  }
  const hostRules = readFileWithRetry(hostPath).replace(/^\uFEFF/, '').trim();
  const hostShared = host === 'codex' ? shared.replaceAll('`skills/rules/references/', '`references/')
    : host === 'antigravity' ? shared.replace('include `/emeth-discipline:<name>` when suggesting one.', 'name the skill when suggesting one.')
    : shared;
  const audience = options.audience === 'subagent' ? 'subagent' : 'main';
  const resolved = resolveReferences(hostShared.replace(HOST_RULES, () => hostRules), skillPath);
  if (audience === 'subagent' && options.inherited) {
    const additions = [...resolved.matchAll(AUDIENCE_BLOCK)]
      .filter(([, reader]) => reader === audience).map(([, , content]) => content.trim()).filter(Boolean);
    return ['Apply the inherited shared Emeth rules. Follow the caller-facing rules below in place of inherited parent-only guidance.',
      ...additions].join('\n\n');
  }
  const baseline = resolved.replace(AUDIENCE_BLOCK, (_match, reader, content) => reader === audience ? content : '');
  const skills = baseline.includes('{{explicit-only-skills}}') ? publicSkills(pluginRoot) : [];
  let withSkills = baseline.replaceAll('{{explicit-only-skills}}', () => formatExplicitOnlySkills(skills));
  // Surface the main entry skills without classifying the user's request in the hook.
  if (host === 'codex' || host === 'claude') {
    const entries = skills.filter(s => ['request', 'intent'].includes(s.name) && !s['disable-model-invocation']);
    const prefix = host === 'codex' ? '$' : '/';
    if (entries.length) withSkills += '\n## Skill descriptions\n\n' + entries.map(s => `- ${prefix}emeth-discipline:${s.name}: ${s.description}`).join('\n');
  }
  const prompt = withSkills.replaceAll('node "{{plugin-root}}/', 'node "<plugin-root>/')
    .replaceAll('{{plugin-root}}', pluginRoot).trimEnd();
  if (!options.language) return prompt;
  // The language setting adds writing rules for that language after the shared rules.
  const languagePath = path.join(pluginRoot, 'skills', 'rules', 'references', `language-${options.language}.md`);
  return `${prompt}\n\n${removeFrontmatter(readFileWithRetry(languagePath)).trim()}`;
}

module.exports = { composeEmethPrompt, rulesFile, listExplicitOnlySkills };
