# Project design preferences

This skill manages `.emeth/architecture.md` at the target project root, independent of global settings and Architecture Memory. Use the explicit project or the nearest enclosing project marker (`.git`, `.emeth` or `docs/architecture/.architecture-memory/manifest.json`). Resolve any root ambiguity before writing. Read only the relevant instructions and exact preferences file, not the record store.

## First use and changes

Use existing guidance; treat missing, unreadable and conflicting guidance differently. With no known choice or prior refusal, recommend a direction based on actual structure or goals. Explain in ordinary terms what becomes easier and what costs more. Allow keeping the present approach or choosing another. Continue diagnosis without requiring setup. Declining writes nothing; do not infer a first visit from an absent file alone.

For a read request, report only. A mismatch with current code warrants explanation, not automatic revision. If saved preferences lack a working reference, offer to connect them without rewriting them. Establish the user's choice and which project files they authorize before saving. Preserve unrelated content and edits; stop the affected write on conflicts or paths redirected outside the project.

## Save and connect

1. Save agreed principles, architectural styles, tradeoff priorities and constraints as applicable in UTF-8 Markdown. Keep the user's vocabulary and scope. Distinguish preferences from hard constraints.
2. Once preferences are saved, add a plain instruction to the authorized project guidance actually loaded for each target host. For example: “When writing or changing code, read `.emeth/architecture.md` relative to the project root and apply its relevant principles and constraints to this change. Report a broken reference rather than repairing it.” Reuse equivalent references, including shared ones. If needed, create only the authorized host's default project file.
3. Verify the saved choices and that each reference resolves to this file. Report saved and connected states separately. If linking fails, preserve the saved file and retry only missing links. A file check does not prove a new session loaded the instruction.

| Host | Project guidance candidates |
| --- | --- |
| Codex | Effective `AGENTS.md`; account for a shadowing `AGENTS.override.md`. |
| Claude Code | `CLAUDE.md` or `.claude/CLAUDE.md` and existing imports. |
| Antigravity | `AGENTS.md`, `GEMINI.md` or an applicable always-on rule in `.agents/rules/`. |

Do not duplicate the preferences in host files. If coverage is uncertain, say which host still needs verification.
