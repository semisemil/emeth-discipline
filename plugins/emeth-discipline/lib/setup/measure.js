'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { getHostAdapter } = require('./hosts');
const { sha256 } = require('./contracts');

function codexBinary(env) {
  const windows = process.platform === 'win32';
  for (const dir of (env.PATH || env.Path || '').split(path.delimiter)) {
    if (!path.isAbsolute(dir) || path.resolve(dir) === process.cwd()) continue;
    const files = windows ? ['codex.exe',
      'node_modules/@openai/codex/node_modules/@openai/codex-win32-' + process.arch +
      '/vendor/' + (process.arch === 'arm64' ? 'aarch64' : 'x86_64') + '-pc-windows-msvc/bin/codex.exe'] : ['codex'];
    for (const file of files) {
      const binary = path.join(dir, file);
      if (fs.statSync(binary, { throwIfNoEntry: false })?.isFile()) return binary;
    }
  }
}

// Use the CLI's local renderer, not an agent turn. Both renders share one
// disposable home, task and model. Never copy user config, auth or history.
function measure({ host, select, env = process.env }) {
  const result = (status, reason) => ({ host, status, reason });
  if (host !== 'codex' || select?.length !== 1 || select[0] !== 'codex.prompt') {
    return result('unsupported', 'no-isolated-renderer');
  }
  let dir;
  try {
    const facts = getHostAdapter(host).inspect({ env });
    if (!facts.supported) return result('unsupported', facts.reason);
    if (facts.conflict) return result('unknown', 'custom-baseline-not-copied');
    const binary = codexBinary(env);
    if (!binary) return result('unknown', 'native-renderer-not-found');
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'emeth-measure-'));
    const home = path.join(dir, 'home');
    const cwd = path.join(dir, 'work');
    fs.mkdirSync(home);
    fs.mkdirSync(cwd);
    const isolated = {
      PATH: env.PATH || env.Path, SystemRoot: env.SystemRoot, HOME: home, USERPROFILE: home,
      CODEX_HOME: home, APPDATA: home, LOCALAPPDATA: home, XDG_CONFIG_HOME: home,
      XDG_DATA_HOME: home, XDG_CACHE_HOME: home, TMP: dir, TEMP: dir, TMPDIR: dir,
    };
    const model = 'gpt-6.3-astra';
    const task = 'Reply ok';
    const base = [
      'model = "' + model + '"', 'model_provider = "local"', 'check_for_update_on_startup = false',
      'cli_auth_credentials_store = "file"', '[model_providers.local]', 'name = "Local renderer"',
      'base_url = "http://127.0.0.1:1/v1"', 'wire_api = "responses"', 'requires_openai_auth = false', '',
    ].join('\n');
    const config = path.join(home, 'config.toml');
    const asset = path.resolve(__dirname, '../../skills/setup/assets/codex.md');
    const observed = [];
    for (const prefix of ['', 'model_instructions_file = ' + JSON.stringify(asset) + '\n']) {
      fs.writeFileSync(config, prefix + base);
      const run = spawnSync(binary, ['debug', 'prompt-input', task], {
        cwd, env: isolated, timeout: 15000, windowsHide: true, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024,
      });
      if (run.error || run.status !== 0) return result('failed', 'local-render-failed');
      const messages = JSON.parse(run.stdout);
      const text = messages.find(m => m.type === 'message' && m.role === 'developer')?.content?.[0]?.text?.trim();
      if (!text || !messages.some(m => m.role === 'user' && m.content?.[0]?.text === task)
          || fs.readFileSync(config, 'utf8') !== prefix + base) return result('unknown', 'unmatched-render');
      observed.push({ characters: [...text].length, bytes: Buffer.byteLength(text), hash: sha256(text) });
    }
    const [before, after] = observed;
    if (after.hash !== facts.bodyHash) return result('unknown', 'prompt-not-observed');
    return { host, status: 'measured', comparison: 'isolated host default versus common base prompt',
      model, task, settingsHash: sha256(base), before, after, savedCharacters: before.characters - after.characters };
  } catch {
    return result('failed', 'check-local-renderer');
  } finally {
    if (dir) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}

module.exports = { measure };
