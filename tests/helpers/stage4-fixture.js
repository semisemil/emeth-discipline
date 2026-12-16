'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { hostIndependentEnv } = require('./host-environment');
const { setupPaths, targetsFor } = require('../../plugins/emeth-discipline/lib/setup/contracts');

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

module.exports = { stage4Fixture };
