const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const { hostIndependentEnv } = require('./helpers/host-environment');

const {
  dashboardDirectory,
  inspectServer,
  stopServer,
} = require('../plugins/emeth-discipline/dashboard/control');

const pluginRoot = path.resolve(__dirname, '../plugins/emeth-discipline');
const processTimeoutMs = 20_000;

function isolatedEnvironment(root) {
  return {
    ...hostIndependentEnv(),
    PLUGIN_DATA: path.join(root, 'plugin-data'),
    APPDATA: path.join(root, 'appdata'),
    HOME: path.join(root, 'home'),
    USERPROFILE: path.join(root, 'home'),
    XDG_CONFIG_HOME: path.join(root, 'config'),
  };
}

test('Windows PowerShell explicit startup closes its output while the dashboard keeps running', {
  skip: process.platform !== 'win32',
}, async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "emeth explicit '한글-"));
  const env = isolatedEnvironment(root);
  const directory = dashboardDirectory({ env });
  t.after(async () => {
    await stopServer({ directory });
    fs.rmSync(root, { recursive: true, force: true });
  });

  const controlPath = path.join(pluginRoot, 'dashboard/control.js');
  const quotedControl = `'${controlPath.replace(/'/g, "''")}'`;
  const result = spawnSync('powershell.exe', [
    '-NoLogo', '-NoProfile', '-NonInteractive', '-Command', `& node ${quotedControl} start`,
  ], {
    encoding: 'utf8',
    env,
    windowsHide: true,
    timeout: processTimeoutMs,
  });
  const status = await inspectServer({ directory });

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.equal(JSON.parse(result.stdout).action, 'started');
  assert.equal(status.status, 'running');
  assert.equal(status.port, 43127);
  assert.equal(fs.existsSync(path.join(directory, 'server.json')), true);
  assert.equal(fs.readdirSync(directory).some((name) => /^server-start-/.test(name)), false);
});
