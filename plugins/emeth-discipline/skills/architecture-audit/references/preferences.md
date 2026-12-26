# Project design preferences

Only Architecture Audit manages `.emeth/architecture.md`, separate from global settings and Memory. Use the specified project or nearest root (`.git`, `.emeth` or `docs/architecture/.architecture-memory/manifest.json`). Read relevant instructions and the exact file, not the record store.

Distinguish missing, unreadable and conflicting guidance. Report reads and discrepancies without editing. For new preferences, recommend a direction in plain terms against current structure or goals, including the tradeoff versus keeping it. File absence alone does not imply first use. Respect refusals.

## Authorized changes

Confirm the chosen direction, root and authorized files from the request or conversation. Preserve existing guidance and unrelated edits. Stop affected writes on conflicts or paths redirected outside the project.

1. Save agreed principles, styles, priorities and constraints in UTF-8 Markdown. Preserve terminology and scope; distinguish preferences from requirements.
2. Only after step 1 succeeds, reference rather than copy preferences in effective project guidance for authorized hosts. Reuse equivalent or shared references; create only an authorized default if needed. Example: “When writing or changing code, read `.emeth/architecture.md` at the project root and apply relevant guidance. Report broken references rather than repairing them.”
3. Verify saved choices and link targets separately. Preserve successful writes; retry only missing links. Report unverified host coverage. File checks cannot prove fresh-session loading.

- Codex: `AGENTS.md` or shadowing `AGENTS.override.md`.
- Claude Code: `CLAUDE.md`, `.claude/CLAUDE.md` or existing imports.
- Antigravity: `AGENTS.md`, `GEMINI.md` or applicable always-on `.agents/rules/`.
