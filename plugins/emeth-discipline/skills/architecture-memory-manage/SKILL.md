---
name: architecture-memory-manage
description: "Manage architecture documents automatically or by request: initialize, reconcile commits, or reorganize."
---

# Architecture Memory Management

A natural-language request for document work is sufficient; the user need not name this skill.
For questions about the project or ordinary conversation capture, use [architecture-memory](../architecture-memory/SKILL.md).

| Requested result | Procedure |
|---|---|
| Initial architecture documents from an existing codebase | [Initialization](references/initialization/workflow.md) |
| Architecture documents reconciled with committed changes | [Update](references/update/workflow.md) |
| Clearer document organization and retrieval | [Maintenance](references/maintenance/workflow.md) |

Invoking this skill alone authorizes routine upkeep. Run `node "<plugin-root>/skills/architecture-memory/scripts/memory.js" check --project-root "<project>"`:

- [Resume interrupted work](../architecture-memory/references/workflow.md#recover-the-pending-operation) first. Initialize only on `architecture-not-found`.
- Connected: update from committed changes. For `current`, `ignored` or no committed HEAD, report the check result and use maintenance only for confirmed retrieval problems.
- Report other connection errors without initializing.

Specific requests take precedence. Combine procedures only as needed for the requested result.
Preserve disabled recording settings. An architecture question does not authorize initialization.
A read-only inspection ends with findings and any useful proposal.
Initialization publishes the documents and reports registration separately.
Update owns advancement of the Git checkpoint after reconciliation; maintenance preserves it.
Report the requested management result and any unfinished checks, then return to the calling task when there is one.
