'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { hostIndependentEnv } = require('./host-environment');
const { setupPaths, targetsFor, pluginVersion } = require('../../plugins/emeth-discipline/lib/setup/contracts');

function stage4Fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'emeth-stage4-'));
  const home = path.join(root, 'home');
  const isolated = hostIndependentEnv();
  for (const key of Object.keys(isolated)) {
    if (/^(PASEO_|OPENAI_|ANTHROPIC_|GEMINI_|CLAUDE_|CODEX_|EMETH_|GOOGLE_APPLICATION_CREDENTIALS)/i.test(key)) {
      delete isolated[key];
    }
  }
  const antigravityAppDataDir = path.join(home, '.gemini', 'antigravity-cli');
  const env = {
    ...isolated, HOME: home, USERPROFILE: home, LOCALAPPDATA: path.join(home, 'localappdata'),
    APPDATA: path.join(home, 'appdata'), XDG_CONFIG_HOME: path.join(home, 'xdg'),
    CODEX_HOME: path.join(home, '.codex'), CLAUDE_CONFIG_DIR: path.join(home, '.claude'),
    GEMINI_CLI_HOME: home, GEMINI_CONFIG_DIR: path.join(home, '.gemini', 'config'),
    PASEO_DIR: path.join(home, '.paseo'), EMETH_SETUP_DIR: path.join(home, 'emeth', 'setup'),
  };
  for (const dir of [home, env.APPDATA, env.XDG_CONFIG_HOME, env.CODEX_HOME, env.CLAUDE_CONFIG_DIR,
    env.GEMINI_CONFIG_DIR, antigravityAppDataDir, env.PASEO_DIR, env.EMETH_SETUP_DIR, env.LOCALAPPDATA]) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const cleanup = () => fs.rmSync(root, { recursive: true, force: true, maxRetries: 10 });
  t?.after(cleanup);
  const options = { env };
  const paths = setupPaths(options);
  const targets = host => targetsFor(host, options);
  // ANTIGRAVITY_APP_DATA_DIR is a host identity signal. Opt in only for that host.
  return { root, home, env, options, paths, targets, antigravityAppDataDir, cleanup };
}

// Synthetic approvals for isolated test installations. The native host pins the
// normalized command separately from the bytes of the entire installation.
function codexConfig(plugin, index = '0:0', platform = process.platform) {
  const command = platform === 'win32'
    ? '9a667bb0f9a036bba25ce5636e64d281ff76d14b5bda49ab8646653bd1150f6a'
    : '2ef66bd450f21cbf3ea28d1a2175212a03e0dfa290cf7c341ec55bb46b9b61f4';
  const hash = createHash('sha256').update('codex-plugin-bundle-v1');
  function bytes(data) {
    const size = Buffer.alloc(8);
    size.writeBigUInt64LE(BigInt(data.length));
    hash.update(size).update(data);
  }
  const pending = [''];
  while (pending.length) {
    const relative = pending.pop();
    const file = path.join(plugin, relative);
    bytes(Buffer.from(relative));
    if (fs.statSync(file).isDirectory()) {
      hash.update('directory');
      for (const child of fs.readdirSync(file).sort().reverse()) pending.push(path.join(relative, child));
    } else {
      hash.update('file');
      bytes(fs.readFileSync(file));
    }
  }
  const id = 'emeth-discipline@emeth-discipline';
  return '# preserve\n[plugins."' + id + '"]\nenabled = true\n' +
    '[hooks.state."' + id + ':hooks/codex-hooks.json:session_start:' + index + '"]\n' +
    'trusted_hash = "sha256:' + command + '"\ntrusted_content_hash = "sha256:' + hash.digest('hex') + '"\n';
}

// Install under each selected host's user root, independently of the CLI session.
function installedSetup(t, host = 'claude') {
  const { spawnSync } = require('node:child_process');
  const assert = require('node:assert/strict');
  const f = stage4Fixture(t);
  const { env } = f;
  const cache = 'plugins/cache/emeth-discipline/emeth-discipline/' + pluginVersion;
  const packages = {
    codex: path.join(env.CODEX_HOME, cache),
    claude: path.join(env.CLAUDE_CONFIG_DIR, cache),
    antigravity: path.join(env.GEMINI_CONFIG_DIR, 'plugins/emeth-discipline'),
  };
  const plugin = host === 'all' ? packages.codex : packages[host];
  for (const dir of host === 'all' ? Object.values(packages) : [plugin]) {
    fs.cpSync(path.resolve(__dirname, '../../plugins/emeth-discipline'), dir, { recursive: true });
  }
  const id = 'emeth-discipline@emeth-discipline';
  const registry = path.join(env.CLAUDE_CONFIG_DIR, 'plugins/installed_plugins.json');
  fs.mkdirSync(path.dirname(registry), { recursive: true });
  fs.writeFileSync(registry, JSON.stringify({ plugins: { [id]: [{ scope: 'user', installPath: packages.claude }] } }));
  const settings = f.targets('claude').agent[0].file;
  fs.writeFileSync(settings, JSON.stringify({ enabledPlugins: { [id]: true }, env: { TOKEN: 'PRIVATE_TOKEN' } }));
  const config = path.join(env.CODEX_HOME, 'config.toml');
  if (host === 'all' || host === 'codex') fs.writeFileSync(config, codexConfig(packages.codex));
  delete env.Path;
  env.PATH = path.join(f.home, 'bin');
  fs.mkdirSync(env.PATH);
  if (host === 'claude') {
    env.CLAUDE_PLUGIN_ROOT = plugin;
    env.CLAUDE_PLUGIN_DATA = path.join(f.home, 'claude-data');
  } else {
    env.PLUGIN_DATA = path.join(f.home, 'data');
    if (host === 'antigravity') env.ANTIGRAVITY_AGENT = '1';
    else env.PLUGIN_ROOT = plugin;
  }
  for (const name of ['codex', 'claude', 'agy']) {
    fs.writeFileSync(path.join(env.PATH, name + (process.platform === 'win32' ? '.exe' : '')), '', { mode: 0o755 });
  }
  const cli = (...args) => {
    const run = spawnSync(process.execPath, [path.join(plugin, 'skills/setup/scripts/setup.js'), ...args], {
      cwd: f.home, env, windowsHide: true, encoding: 'utf8', timeout: 40000,
    });
    assert.ifError(run.error);
    assert.equal(run.stderr, '');
    assert.doesNotMatch(run.stdout, /PRIVATE_TOKEN/);
    const result = JSON.parse(run.stdout);
    assert.equal(run.status, result.action ? 1 : 0, run.stdout);
    return result;
  };
  const apply = (host, ...args) => {
    const selection = ['--host', host, ...args];
    const preview = cli('plan', ...selection);
    assert.match(preview.planDigest || '', /^[0-9a-f]{64}$/, JSON.stringify(preview));
    const result = cli('apply', ...selection, '--expect', preview.planDigest);
    assert.ok(['applied-pending-session', 'unchanged'].includes(result.status), JSON.stringify(result));
    return result;
  };
  function interruptApply(destination, ...choice) {
    const approved = cli('plan', ...choice);
    assert.ok(approved.planDigest);
    const guard = path.join(f.home, 'interrupt.cjs');
    fs.writeFileSync(guard, [
      "const fs = require('node:fs');",
      'const rename = fs.renameSync;',
      'fs.renameSync = (from, to) => {',
      '  rename(from, to);',
      '  if (to === process.env.INTERRUPT) process.exit(41);',
      '};',
    ].join('\n'));
    const child = spawnSync(process.execPath, ['--require', guard, path.join(plugin, 'skills/setup/scripts/setup.js'),
      'apply', ...choice, '--expect', approved.planDigest], {
      cwd: f.home, env: { ...env, INTERRUPT: destination }, encoding: 'utf8', windowsHide: true,
    });
    assert.equal(child.status, 41, child.stderr);
  }
  return { ...f, plugin, packages, config, settings, cli, apply, interruptApply };
}

module.exports = { stage4Fixture, installedSetup, codexConfig };
