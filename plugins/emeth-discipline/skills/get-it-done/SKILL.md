---
name: get-it-done
when_to_use: "Explicit request to coordinate the work needed for the requested outcome."
disable-model-invocation: true
description: "Explicit request only: choose and complete the workflows needed for the requested investigation, design, implementation, verification, or measurement."
---

Use this full workflow only when the user explicitly selects get-it-done.
A general request to perform work does not select it.

When the requested scope or completion criteria need agreement first, clarify them through [clarify-request](../clarify-request/SKILL.md) and resume here with the agreed brief and checklist.
For outcomes beyond implementation, use [outcome routing](../../references/workflow/outcome-routing.md). Combine the relevant procedures when the request spans several outcomes, and use any fitting available skill or project procedure for specialized sub-deliverables while verifying against the original requirements.

## Implementation

For source-equivalent ports, structural refactors and code-writing quality, apply [source equivalence](../../references/exact-port/workflow.md), [structural proof](../../references/refactor-proof/workflow.md) and [code-writing guidance](../review/references/quality/references/code.md) as applicable.

Run `node "<plugin-root>/skills/get-it-done/scripts/guide.js" route` with the first relevant reads. Apply the returned [implementation criteria](../../references/implementation/workflow.md#implementation-workflow) as decisions arise, without a separate planning round.
Use the appropriate [playbook](../../references/implementation/workflow.md#playbooks). The guide also locates procedures on demand: `sketch` for structural choices, `design` for persistent documents, `review` for independent review and `implement` for playbook paths. These are lookups, not required stages.
For explicitly selected workflows follow [their role assignments](../../references/implementation/workflow.md#applying-the-decisions). Preserve user checkpoints and the task's reproduction, equivalence and delivery obligations.

## Independent work

Use distinct agents for selected roles. If no independent agent is available, report unmet independence rather than substituting self-review. Assign a problem, decision or outcome, not a list of suspected issues. Share the original task, accepted constraints, relevant baseline and owned paths by reference. Leave discovery and judgment within that scope to the assignee. Use a fresh judge. For other roles prefer a shared factual fork; start fresh if history would reveal a proposed solution, interpretation or preference. Follow [delegation settings](../../references/implementation/references/subagents.md) and the host's completion mechanism.

- Independent tests: dispatch before sharing solutions. Name the assignment `lite_test_author` (Claude Code: Agent description). Give the public interface, conventions and distinct test paths. Have the author use the [implementation prompt](../../references/pstack/implementation-prompt.md) to select cases and derive expectations independently. Return the path, command, coverage and result or blocker.
- Design candidates: use [Blueprint](../../references/implementation/references/blueprint.md#phase-b-sketch). Return each open decision's mechanism, decisive tradeoff and unresolved constraints.
- Independent review: assign the selected decision or integrated behavior and affected existing contracts. Give the judge [review](../review/SKILL.md) as its sole role procedure, with the target revision and available evidence. The [review coordination rules](../../references/ensemble/workflow.md#independent-review) are for the caller.

Progress on independent work while waiting. Use bounded waits when nothing else can proceed. Reuse replies and checks for their covered outcomes. Ask for a missing fact before reading a session excerpt. Keep a single copy of each needed artifact and patch only affected parts.

## Integration

Run required checks and any independent tests on the integrated artifact. For material decisions, judge what the evidence rules out, not just whether checks pass. If a plausible mistake remains indistinguishable, close that gap with the smallest decisive observation. Reopen independent work only where needed.
When evidence conflicts, trace it to the expectation, implementation or design premise. If an independent test and the implementation disagree, compare both predictions with the original contract before correcting the unsupported part.
Carry material interpretation disputes into the assigned review even after the test passes. Give the judge the distinguishing input and original requirements without either side's conclusion. Have the judge derive the expected outcome before inspecting the competing answers.

A valid counterexample blocks clearance even without a runnable reproduction. Have the owner fix material findings and rerun affected checks. Send the same judge the changes since review and new evidence for recheck. Escalate unresolved contract decisions to the user. Report unmet requirements and unverified outcomes rather than claiming completion.
When project instructions name a test harness or missing or unusable test infrastructure blocks required verification, follow [project harness](../../references/workflow/verification.md#project-harness) and resume verification with the returned commands and evidence.
