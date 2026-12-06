---
name: architecture-memory-manage
description: "Initialize architecture documents, reconcile them with committed code changes, or reorganize them for better retrieval when that work is requested."
when_to_use: "Requested initialization, commit reconciliation or reorganization of architecture documents."
---

# Architecture Memory Management

A natural-language request for document work is sufficient; the user need not name this skill.
For questions about the project or ordinary conversation capture, use [architecture-memory](../architecture-memory/SKILL.md).

| Requested result | Procedure |
|---|---|
| Initial architecture documents from an existing codebase | [Initialization](references/initialization/workflow.md) |
| Architecture documents reconciled with committed changes | [Update](references/update/workflow.md) |
| Clearer document organization and retrieval | [Maintenance](references/maintenance/workflow.md) |

An architecture question does not authorize initialization.
A read-only inspection ends with findings and any useful proposal.
Preserve disabled recording settings and each procedure's publication, recovery and validation conditions.
Initialization publishes the documents and reports registration separately.
Update owns advancement of the Git checkpoint after reconciliation; maintenance preserves it.
Combine operations only when the request requires their results.
Report the requested management result and any unfinished checks, then return to the calling task when there is one.
