'use strict';

// Planning and journal recovery use the same policies, even without a running host.
module.exports = {
  claude: require('./claude-settings').settings,
  codex: require('./codex-prompt').settings,
  antigravity: require('./paseo-settings').settings,
};
