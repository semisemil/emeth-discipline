# Antigravity model settings

Use `inherit` by default for subagents so delegated work keeps the active model unless the user or task calls for a different tier (`pro`, `flash`, or `flash_lite`).
Use `research` for read-only exploration and `self` or a defined subagent when write or command tools are needed.
