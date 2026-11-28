# Codex write-access recovery

If the sandbox already allows writes to the directory, report the remaining filesystem or lock error.
Otherwise, tell the user which directory needs access and add only its absolute path through the permitted edit or approval mechanism.

- If `default_permissions` selects a permission profile, use its [filesystem settings](https://learn.chatgpt.com/docs/config-file/config-reference#configtoml).
- In `workspace-write` without a selected profile, use `[sandbox_workspace_write].writable_roots` in `$CODEX_HOME/config.toml`, falling back to `~/.codex/config.toml`.

Preserve existing settings, sandbox mode and managed restrictions.
If editing is blocked, report setup as pending with the configuration path and required entry.
Retry the failed operation once the session can write.
If the saved change has not taken effect, tell the user to start a new Codex session.
