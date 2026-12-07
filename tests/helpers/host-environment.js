'use strict';

function hostIndependentEnv() {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    const name = key.toUpperCase();
    if (name.startsWith('ANTIGRAVITY_') || name.startsWith('CLAUDE_PLUGIN_') ||
        ['PLUGIN_ROOT', 'PLUGIN_DATA', 'CODEX_THREAD_ID', 'CODEX_HOME', 'CLAUDECODE', 'CLAUDE_CONFIG_DIR'].includes(name)) {
      delete env[key];
    }
  }
  return env;
}

module.exports = { hostIndependentEnv };
