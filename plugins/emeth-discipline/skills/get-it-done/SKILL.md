---
name: get-it-done
description: "Coordinate delivery when requested or when dependencies between outcomes, roles or checkpoints need orchestration."
when_to_use: "Coordinate dependent work or carry out an explicitly assigned plan."
---

# Get It Done

Reuse the agreed brief and checklist. If starting without them, use [request](../request/SKILL.md) for intake and resume here without repeating settled choices.

For each deliverable, identify what depends on it and what evidence distinguishes success from plausible failures. Use [outcome routing](../../references/workflow/outcome-routing.md) for non-implementation work. Carry findings into authorized follow-ups only. Keep user-selected methods, roles, approval boundaries and mandatory checks.

## Implementation

Inspect the contract and affected paths first. Use the route only for decisions that still need guidance. Before dependent edits, obtain and apply the complete result, including background output.
The route supplies `workflow.md` and selected procedures once. Omit `--defer-roles` for required independent work or checkpoints. If needed later, read [coordination](../../references/workflow/independent-work.md) before assignments.

```text
node "<plugin-root>/skills/get-it-done/scripts/guide.js" route --defer-roles [feature|bug-fix|refactoring|tailored]... [--large|--coupled]
```

Choose change types and scale independently. Select only procedures needed now; use the links to read only missing procedures.
If the preview is truncated, read the full saved output before proceeding. If unavailable, read the missing sources.

## Delivery

Pause only work blocked by a decision, permission or prerequisite. Resume it as soon as the block clears.
Continue independent work. Reuse valid evidence when resuming.
Integrate deliverables and check their interactions and combined result against the original request.

## Final code review

For code changes, finish the integrated implementation and its tests. Run the initial checks and wait for their results before loading either review skill. Do not prefetch them during planning, editing or verification.
Then run [review](../review/SKILL.md) with its [slop checks](../review/references/quality/references/code-audit.md) and [architecture-audit](../architecture-audit/SKILL.md) on the same stable result. These two checks can run in parallel.
Group repairs before handoff; rerun affected checks, the repaired failing cases, and existing passing cases for other callers sharing the same rule, then supply the delta and new evidence. Recheck both verdicts only for judgments invalidated by the change and the affected scope, reusing valid verdicts and evidence. Close the review checklist item only with evidence for behavior and structure on the version being delivered.
Report remaining blockers, missing proof and their impact.
