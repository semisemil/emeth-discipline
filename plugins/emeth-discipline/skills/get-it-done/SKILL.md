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

Advance independent work while waiting, then use bounded waits. Ask for missing facts before reading transcripts.

## Integration

Run required checks and independent tests on the integrated result. During review, finish outstanding checks without redoing the review or changing its target. Start from the limits of the evidence handed back. If a test set a material interaction aside, restore it and observe the combined result. Check the required effects as well as the prescribed procedure. One does not waive the other.
Resolve competing predictions from the accepted contract. For each affected subject, apply the stated limits before deciding the required effect. Correct unsupported code and proposed tests together. Even after a fix, pass material disputes to the assigned judge as an open question with the distinguishing case and sources, not proposed answers.

A supported counterexample blocks clearance even without a runnable reproduction. Group related fixes, rerun affected checks and send the same judge the combined changes and new evidence. Ask the user when the accepted requirements themselves conflict or leave a necessary decision open, not merely because contributors disagree. Report unmet or unverified outcomes.
When project instructions name a test harness or missing or unusable test infrastructure blocks required verification, follow [project harness](../../references/workflow/verification.md#project-harness) and resume verification with the returned commands and evidence.
