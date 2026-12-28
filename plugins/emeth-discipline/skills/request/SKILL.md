---
name: request
description: "Default entry for general work requests, including clear requests to implement, add features, fix or refactor code. Excludes standalone reviews and interviews."
when_to_use: "Intake for a new task or agreement on its scope and completion. Direct specialist requests go to the relevant skill."
---

# Request

Handle direct explanation, review, design and status requests without general intake.

## Brief

Use the conversation, prior decisions and relevant sources. Ask only about unresolved choices that change scope or completion. For a local gap ask directly. Proceed without questions when the request settles the work.

- **Purpose:** users, problem, desired change and any explicitly chosen solution.
- **Scope:** outcomes, boundaries, constraints, priorities, dependencies and deliverable formats that matter. Separate user decisions from delegated choices.
- **Completion:** observable checks grounded in agreed examples or targets. Separate delivery criteria from later impact.

Surface conflicting assumptions, missing failure or boundary behavior and consequences. Settle decisions needed to define the work. Flag assumptions for user review and remaining investigations or decisions.

## Checklist and handoff

Present the brief and checklist once in conversation. For a clear task, keep them short and proceed in the same turn. Save only when requested or required by the caller. Group by outcome in dependency order, covering all requirements. One line per item, exactly:

`1. <work>: <done condition> / pending`

If the next step is undecided, offer relevant choices, expected outcomes and suitable skills. Wait for selection.
Resume an existing workflow or perform authorized work directly. Use [get-it-done](../get-it-done/SKILL.md) only when the user requests coordination or dependent deliverables, roles or checkpoints need it.

Before editing, collect evidence the change would erase. Reproduce a reported failure. Before merging paths, run a [behavior comparison](../../references/refactor-proof/workflow.md#before) that exposes any differences in which inputs each caller evaluates and when. Preserve the results for comparison after the change.

## Final code review

For code changes, finish the integrated implementation and its tests. Run the initial checks and wait for their results before loading either review skill. Do not prefetch them during planning, editing or verification.
Then run [review](../review/SKILL.md) with its [slop checks](../review/references/quality/references/code-audit.md) and [architecture-audit](../architecture-audit/SKILL.md) on the same stable result. These two checks can run in parallel.
After repairs, rerun affected checks and recheck both verdicts where the result changed. Close the review checklist item only with evidence for behavior and structure on the version being delivered.
