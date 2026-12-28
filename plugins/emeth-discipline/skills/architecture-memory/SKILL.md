---
name: architecture-memory
description: "Retrieve project meanings and decisions, and record durable context established in conversation in connected architecture documents."
when_to_use: "Durable architecture context or incomplete lookups."
---

# Architecture Memory

Read and maintain connected project architecture documents under `.emeth/documents.json`, defaulting to `docs/architecture`.
Codex's built-in memory has separate instructions and storage.
With no connection, do not scan or initialize merely because architecture is mentioned.
Read-only requests and disabled recording settings suppress writes.
For initialization, commit reconciliation or reorganization, use [architecture-memory-manage](../architecture-memory-manage/SKILL.md).

## Retrieve

Start with connected records for project meanings, policy and rationale, and with owning source files for exact current code behavior.
Batch independent reads and open a second source only for a gap, conflict, freshness question or required code verification.

```text
node "<plugin-root>/skills/architecture-memory/scripts/memory.js" lookup --project-root "<project>" --topic "<subject>" --topic "<other subject>"
node "<plugin-root>/skills/architecture-memory/scripts/memory.js" search --project-root "<project>" --query "<topic>" --path <code-path>
node "<plugin-root>/skills/architecture-memory/scripts/memory.js" read --project-root "<project>" --id <selected-id> --revision <search-revision>
```

Use `--history` for past decisions, alternatives or ADRs.
On later reads in the same uncompacted context, pass `--seen <receipt>` for sections whose full text and preamble remain in context; never reuse receipts after compaction or across agents.
Apply recorded withdrawals within scope, omit values the user asked to forget, apply accepted conditional decisions when their trigger holds, and verify live implementation separately when needed.
For history interpretation, no matches, paging, output limits or failures, use [references/retrieval.md](references/retrieval.md).

## Capture

At a settled decision or meaningful boundary, compare what the conversation established with what the documents explain. Capture missing durable premises, agreed constraints, exceptions and decision rationale even when no code changed. Unchanged facts need no rewrite.
Follow [document form](references/document-form.md) and [recording guide](references/recording.md) for placement, `author.js append` (ordinary new context in `context`), `author.js decision` (architectural or business ADRs), revisions, withdrawals and routing metadata.
Conversation capture leaves the Git checkpoint unchanged (reconciled later by `architecture-memory-manage`). Report changed topics compactly and report recording failures separately from successful design or implementation work.
