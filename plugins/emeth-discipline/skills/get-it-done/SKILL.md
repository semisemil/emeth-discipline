---
name: get-it-done
when_to_use: "Explicit request to coordinate the work needed for the requested outcome."
disable-model-invocation: true
description: "Explicit request only: coordinate work and verification."
---

# Get It Done

Coordinate only when explicitly selected. Continue from the agreed brief and checklist. If scope or completion needs agreement, use [clarify-request](../clarify-request/SKILL.md) for the gap and resume without repeating settled choices.

For each deliverable, identify what depends on it and what evidence distinguishes success from plausible failures. Use [outcome routing](../../references/workflow/outcome-routing.md) for non-implementation work. Carry findings into authorized follow-ups only. Keep user-selected methods, roles, approval boundaries and mandatory checks.

## Implementation

Run this with the first relevant reads. The route supplies `workflow.md`, coordination and selected procedures once; use it instead of separate reads.

```text
node "<plugin-root>/skills/get-it-done/scripts/guide.js" route [feature|bug-fix|refactoring|tailored]... [--large|--coupled]
```

Choose change types and scale independently. Omit unknowns; use the links to read only missing procedures.
If the preview is truncated, read the full saved output before proceeding. If unavailable, read the missing sources.

## Delivery

Pause only work blocked by a decision, permission or prerequisite. Resume it as soon as the block clears.
Continue independent work. Reuse valid evidence when resuming.
Integrate deliverables and check their interactions and combined result against the original request.
Report remaining blockers, missing proof and their impact.
