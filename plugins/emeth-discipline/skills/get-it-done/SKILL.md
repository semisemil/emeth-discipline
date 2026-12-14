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

With the first relevant reads run `node "<plugin-root>/skills/get-it-done/scripts/guide.js" route`, appending the applicable playbook name (`feature`, `bug-fix` or `refactoring`) when known. This loads the [decision criteria](../../references/implementation/workflow.md#implementation-workflow), selected playbook and code guidance together. Load missing procedures only as needed.
For explicitly selected workflows follow [their assignments](../../references/implementation/workflow.md#applying-the-decisions). Preserve requested checkpoints and reproduction, equivalence and delivery obligations. Use [Blueprint](../../references/implementation/references/blueprint.md#phase-b-sketch) for selected design work; use a fresh judge for design review.

## Bind independent work

Choose roles per outcome. Give each a distinct agent, the original request, accepted constraints, baseline and owned paths. Pass artifacts and observations, not the owner's interpretations or suspected defects. Use [delegation settings](../../references/implementation/references/subagents.md) and host completion. Report unmet independence rather than substituting self-review.

For selected roles fork from neutral facts **before** choosing a solution. Use fresh sessions if history could bias a role or the host cannot resume it. Assign the applicable procedure below by its command; it includes the referenced role instructions.

- Independent tests: Name the assignment `lite_test_author` (Claude Code: Agent description). Procedure: `node "<plugin-root>/skills/get-it-done/scripts/guide.js" role lite_test_author`. Publish [independent tests](../../references/pstack/implementation-prompt.md) from the baseline without seeing or running the candidate.
- Implementation judge: assign [review](../review/SKILL.md). A fork waits immediately for the ready notice; otherwise start fresh when ready. Give the judge this first action **in the assignment**: run `node "<plugin-root>/skills/get-it-done/scripts/guide.js" role judge --tests <assigned test paths>` alone. This opens the expectations, not the product. Decide what the contract demands and which assertion might be wrong **before** fetching the implementation or results. With no suitable files use `role judge` and the equivalent evidence. Reserve a distinct test path for executable findings when in scope.

## Execute by decision

Own coupled implementation, integration checks and delivery. Use the host's batch or scripting facility to run each chain up to its next judgment or permission boundary. Combine independent reads. Make the required checks on the real artifact a reusable operation that returns individual outcomes and relevant failure evidence. Apply a coherent change and run the operation together when possible. Keep approval boundaries and stop dependent steps on failure.

Preserve original cases through the first run. Finish the integrated checks, including the real artifact, before handing off a fixed target. Give the judge the test paths and references to the candidate and evidence, not your diagnosis. During review keep the target stable. Wait for the combined verdict via the host rather than running a parallel investigation or reacting to partial results. Act immediately on blockers.
Resolve competing predictions from the accepted contract. For each affected subject, apply the stated limits before deciding the required effect. Correct unsupported code and proposed tests together. Even after a fix, pass material disputes to the assigned judge as an open question with the distinguishing case and sources, not proposed answers.

Group repairs. Replay affected checks and the judge's unchanged regression cases on the repaired target. An observed failure followed by a pass closes only the exact behavior the judge designated as mechanically decidable. Return changed assumptions, altered checks, other affected behavior, unresolved issues and required rechecks to the same judge with the delta. A supported counterexample blocks clearance even without a runnable reproduction. Ask only about necessary user decisions; report unmet obligations.
When project instructions name a test harness or missing or unusable test infrastructure blocks required verification, follow [project harness](../../references/workflow/verification.md#project-harness) and resume verification with the returned commands and evidence.
