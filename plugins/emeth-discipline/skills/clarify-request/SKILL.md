---
name: clarify-request
description: "Agree a work brief, scope and observable completion criteria with the user."
when_to_use: "A work request is underspecified or needs agreement on scope or completion."
---

# Clarify Request

For a single missing fact or local choice, ask directly. Route direct explanation, review, design and status requests without general intake.

## Brief

Resolve facts from the conversation and relevant sources. If the user's goal remains ambiguous, follow [Intent](../intent/SKILL.md) for that gap **before asking the first question**. For an interview alone, stop with Intent. Otherwise ask only what still changes scope or completion.

- **Purpose:** users, problem, desired change and any explicitly chosen solution.
- **Scope:** outcomes, boundaries, constraints, priorities, dependencies and deliverable formats that matter. Separate user decisions from delegated choices.
- **Completion:** observable checks grounded in agreed examples or targets. Separate delivery criteria from later impact.

Surface conflicting assumptions, missing failure or boundary behavior and consequences. Settle decisions needed to define the work. Flag assumptions for user review and remaining investigations or decisions.

## Checklist and handoff

Present the brief and checklist in conversation. Save only when requested or required by the caller. Group related steps by outcome in dependency order, covering all requirements. One line per item, exactly:

`1. <work>: <done condition> / pending`

If the next step is decided, return both to the caller and continue without asking again. Ordinary implementation proceeds directly, not via `get-it-done` unless selected.
Otherwise offer next steps suited to the goal, readiness and unknowns, with expected outcomes and relevant skills under the shared rules. Wait for selection.
