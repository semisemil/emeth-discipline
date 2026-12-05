---
name: clarify-request
description: "Establish a brief, agree a minimal checklist, and execute with item-level evidence."
when_to_use: "Task start or changed requirements, even for detailed requests or requests to finish without questions."
---

# Clarify Request

Own the brief, approved checklist and evidence-based completion in the calling conversation. Continue from settled requirements and approvals.
For a delegated assignment, fulfill its supplied completion contract and return results or consequential gaps to the caller.

## Interview and establish the brief

Check even detailed requests for assumptions, conflicts, missing conditions and unclear success criteria.
Establish from the conversation and relevant sources:

- **Purpose:** intended users, problem and desired change; preserve an explicitly chosen solution.
- **Scope:** required outcomes, boundaries, constraints, priorities, resources, access, dependencies, output format and destination where material. Separate delegated choices from user decisions.
- **Completion:** observable conditions and verification, grounded in agreed examples, references or supported targets. Distinguish delivery acceptance from impact measurable only after delivery.

Resolve factual questions from available materials. Ask the user about unresolved intentions, priorities or choices that change the work or its acceptance, settling prerequisite decisions first.

Ask one focused question or a small independent group. Offer a recommendation with reasons and alternatives, keeping proposals distinct from user decisions.
Use examples to clarify vague or subjective expectations; surface contradictions and missing failure or boundary behavior with their consequences.

Update the brief from each answer and resolve new consequential gaps, reusing settled decisions.
Move to planning when no unresolved user decision would materially change the work or its acceptance; a detailed request may reach this point immediately.
If the goal remains uncertain, propose a bounded investigation to supply the missing decision basis.

## Agree the execution plan

Create the smallest checklist of verifiable results covering the brief and original requirements, in dependency order. Combine routine steps serving one result.
Use the following fixed, one-line format throughout planning, updates and final reporting. An item changes from pending to completed as follows:

```text
- [ ] 1. <work>: <done condition> / pending
- [x] 1. <work>: <done condition> / <artifact/check>: <observed result>
```

Copy the approved item number, work and done-condition text verbatim on every update. Change only the checkbox and the field after ` / `; plan revisions follow the approval rules below.
Before implementation, record the checklist in the host's task-plan tool when available, otherwise in the conversation. Maintain this single checklist; use a project artifact when requested or required by an invoked workflow.

Present the brief, checklist and any open decisions. Proceed with work already authorized by the request or prior agreement.
Obtain approval before dependent work only for unresolved user decisions, changes to agreed outcomes, constraints or acceptance conditions, or an explicitly requested approval checkpoint.
Resolve corrections and state necessary assumptions within the user's delegation; continue independent authorized work.
For a request limited to interviewing, a brief or a plan, deliver that requested result without expanding into implementation.

## Execute and collect evidence

Use [get-it-done](../get-it-done/SKILL.md) for development work through implementation and verification.
Use [architecture-coop](../architecture-coop/SKILL.md) for architecture design or redesign.
Use [development-design](../development-design/SKILL.md) for writing or revising development Designs.

Mark the current item's evidence field as in progress. Once its full done condition is established, replace that field with the actual artifact/check reference and observed result, and check `[x]` in the same update. Save the updated item before dependent work starts.
Shared evidence can support several items: record the result once and reference it from each applicable item.
Keep failed or unverified conditions incomplete with their specific gaps; continue independent authorized work where possible.
Update the checklist only when required work, dependencies or completion conditions change. Obtain user approval before dependent work for changes to agreed outcomes, constraints or acceptance conditions.
Reuse evidence while its relevant inputs and conditions remain unchanged; reopen affected items after changes.

## Verify and complete

Reconcile the checklist with the original requirements, accepted brief and actual result: every required outcome must be covered.
Return the updated checklist as the completion report in the fixed format above.
Complete the task only when all required items have supporting evidence and meet their conditions; otherwise show the open items and their gaps.
