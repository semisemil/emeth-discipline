---
name: get-it-done
when_to_use: "Explicit request to coordinate the work needed for the requested outcome."
disable-model-invocation: true
description: "Explicit request only: coordinate work and verification across requested outcomes."
---

# Get It Done

Coordinate only when explicitly selected. Continue from the agreed brief and checklist. If scope or completion needs agreement, use [clarify-request](../clarify-request/SKILL.md) for the gap and resume without repeating settled choices.

For each deliverable identify what proves it and what depends on it. Use [outcome routing](../../references/workflow/outcome-routing.md) for non-implementation work. Carry findings into authorized follow-ups only. Keep user-selected methods, roles, approval boundaries and mandatory checks.

## Implementation

Load the [shared decisions](../../references/implementation/workflow.md) with the first relevant reads:

```text
node "<plugin-root>/skills/get-it-done/scripts/guide.js" route [feature|bug-fix|refactoring|tailored]... [--large|--coupled]
```

Include each known change type and, independently, the applicable scale flag. Omit unknown selections and follow the returned links for missing procedures only. Bind selected independent roles before solution work.

## Delivery

Keep coupled work and integration with the coordinator. Run independent work up to the next decision, permission boundary or failed prerequisite. Resume from verified outputs and open dependencies, retaining unaffected evidence. Check the combined result against the original request, including interactions between deliverables. Report remaining blockers, missing proof and their impact.
