---
name: clarify-request
description: "Clarify underspecified requests or agree scope and completion criteria when they are not yet settled."
when_to_use: "The requested outcome needs clarification or its scope or completion criteria need agreement."
---

# Clarify Request

## Interview and establish the brief

Reuse requirements already established in this conversation.
For work requests, check assumptions, conflicts, missing conditions and unclear success criteria.
A direct explanation, review, design or status request can use its relevant skill without a separate general intake.
Establish from the conversation and relevant sources:

- **Purpose:** intended users, problem and desired change; preserve an explicitly chosen solution.
- **Scope:** required outcomes, boundaries, constraints, priorities, resources, access, dependencies, output format and destination where material. Separate delegated choices from user decisions.
- **Completion:** observable conditions and verification, grounded in agreed examples, references or supported targets. Distinguish delivery acceptance from impact measurable only after delivery.

Resolve factual questions from available materials and ask the user about unresolved choices that change the scope or completion criteria.
Surface missing failure or boundary behavior and its consequences.
Resolve decisions needed to define the work; represent remaining uncertainties as investigation work or explicit decisions to be made.

## Complete the checklist

Create a checklist in dependency order, grouping steps that serve one result while retaining all required content.
Write every item on one line using this exact format, including the work, completion criterion and `/ pending`:

```text
1. <work>: <done condition> / pending
```

Present the checklist in the conversation; use a project artifact only when requested or required by the calling workflow.

Separate optional suggestions from required work and identify assumptions the user needs to assess.
The checklist is complete when the user can assess the intended work, completion criteria and remaining uncertainties.

## Present next-step choices

Present the brief and completed checklist, then choose useful next steps from the task's purpose, readiness and remaining uncertainties.
For each choice, explain its expected outcome and recommend an available skill when it fits the task.

Wait for the user's selection unless they already chose the next step.

Explicit-only skills retain their invocation boundary: a general request to improve or implement something is not a request to use get-it-done.
If the user has already chosen the next work, return the brief and checklist to the calling conversation and continue that work without repeating the choice.
For authorized implementation without the full get-it-done workflow, use the [execution procedure](../../references/workflow/execution.md).
