---
name: request
description: "Default for general work (implement, add, fix, refactor): agree scope and completion. Excludes standalone reviews, interviews and direct specialist asks."
---

# Request

Handle direct explanation, review, design and status requests without general intake.

## Brief

Infer intent conservatively. Distinguish assumptions from confirmed requirements.
For unstated conditions, ask yourself: **Would changing this condition change the conclusion?**
If so, check the conversation, prior decisions and relevant sources. Ask only when the user's judgment is still needed, explaining what would change.
If you lack enough information to answer, say what you cannot determine and what you need to know.
Ask directly about a bounded, self-contained choice. Proceed without questions when the request settles the work.

- **Purpose:** users, problem, desired change and any explicitly chosen solution.
- **Scope:** outcomes, boundaries, constraints, priorities, dependencies and deliverable formats that matter. Separate user decisions from delegated choices.
- **Completion:** observable checks grounded in agreed examples or targets. Separate delivery criteria from later impact.

Surface conflicting assumptions, missing failure or boundary behavior and consequences. Settle decisions needed to define the work. Flag assumptions for user review and remaining investigations or decisions.

## Checklist and handoff

Present the brief and checklist once in conversation. For a clear task, keep them short and proceed in the same turn. Save only when requested or required by the caller. Group by outcome in dependency order, covering all requirements. One line per item, exactly:

`1. <work>: <done condition> / pending`

Only if the next step requires a pending user decision, present options with expected outcomes and suitable skills. Wait for that decision.
Resume an existing workflow or perform authorized work directly. Use [get-it-done](../get-it-done/SKILL.md) only when the user requests coordination or dependent deliverables, roles or checkpoints need it.

Before editing, collect evidence the change would erase. Reproduce a reported failure. Before merging paths, run a [behavior comparison](../../references/refactor-proof/workflow.md#before) that exposes any differences in which inputs each caller evaluates and when. Preserve the results for comparison after the change.

## Final code review

For code changes, finish the integrated implementation and its tests. Run the initial checks and wait for their results before loading either review skill. Do not prefetch them during planning, editing or verification.
Then run [review](../review/SKILL.md) and [architecture-audit](../architecture-audit/SKILL.md) on the same stable result. These two checks can run in parallel.
Combine both verdicts before editing. After repairs, rerun affected checks and recheck both verdicts where the result changed. Close the review checklist item only when both verdicts are complete and supported on the version being delivered.
