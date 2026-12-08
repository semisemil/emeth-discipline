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

Get the current decision criteria with `node "<plugin-root>/skills/get-it-done/scripts/guide.js" <stage>`:

- `route` at entry to ground the request and select the implementation workflow. Pair it with the first relevant project reads.
- `sketch` when selecting or reusing the internal design.
- `design` when preparing the selected Design.
- `review` when assigning independent review.
- `implement` when entering the implementation procedure and selecting the playbook.

Assign design candidates, the independent test author and the judge to separate agents when the selected workflow calls for those roles. Delegate additional work when it resolves a material uncertainty.

Reuse completed work by reference and edit only what changes. Scope queries to the next decision and filter output to relevant excerpts, check status and actionable failures. Expand a query when the result leaves a material question open.

The following context rules take precedence over playbook defaults for delegated assignments.
When a delegate needs context already gathered by the parent, prefer a host-supported fork that can reuse the shared prefix.
On Codex, use `fork_turns: "all"` when the inherited settings suit the role. On Claude Code, use the Agent tool with `subagent_type: "fork"`. When the host does not support conversation fork (such as Antigravity `invoke_subagent`), pass a compact factual baseline and the relevant file paths directly.
Give the fork only its assignment and the decision its result must support. Before forking, read only what is needed to select the workflow and give candidates and independent test authors a shared factual baseline. Dispatch them once they can start from that baseline. Read role-specific evidence and later-stage references in the session that needs them. Read reporting references when preparing the response they govern.
Use a fresh session with the necessary source evidence when the role must reach an independent conclusion and the parent history would reveal excluded work, or when the assignment does not need parent history and fits an independent managed session (using an independent agent session tool from the host or surrounding environment when available, or a fresh host subagent otherwise).
For Separate implementation and tests, dispatch the independent test author from the shared factual baseline before collecting design candidate results. Name that assignment `lite_test_author` so the role can receive its output budget notice; on Claude Code, use that name as the Agent tool's `description`. Supply the accepted public interface when the author needs it to run the checks.

Give each delegate its role-specific output contract, including in fresh-session handoffs:

- Design candidate: one entry per open decision with the proposed mechanism, decisive tradeoff and any unresolved constraint. Reference shared requirements by location.
- Independent reviewer: return one line of clearance, or one entry per material finding with its location, counterexample and expected result. On re-review report only changed findings and remaining blockers.
- Test author: write one compact executable scenario through the public entry point that distinguishes the required behavior from a plausible implementation error. Derive its inputs and expected observations independently from the original task and baseline. Add another scenario when a required independent observation cannot be exercised by the first. Use the project's established test configuration and fixture patterns, and reuse existing checks. Fix test setup failures within the assignment and rerun the affected check before handing back the result. Return the path, run command, covered outcomes, and result or prerequisite.

Return intermediate work directly when the next decision can use the reply. When a file is needed, write it once and pass its path and outcome. Use the selected artifact as the starting copy and generate only the changes. Keep recurring checks executable so the next role or revision can invoke them by name.
Return one result through the host's completion mechanism; contact the parent earlier only for a blocking decision. When a check is running and no independent work remains, use the host's bounded wait. Return to model judgment when a result, actionable failure, or required input becomes available.

Use the selected Design as the implementation memo. Link source requirements, record the decisions and checks needed for the next stage, and pass the memo by path. For a single-file Design, pipe the Markdown body directly to the bundled writer's `create --input-format markdown` command. For linked detail documents, use the [document-set input](../design/references/document-operations.md#create). Use the saved path and update affected passages by patch. Carry the approved review target and revision forward in the memo.

If a material finding cannot be resolved within the agreed contract, stop re-review and ask the user for the blocking decision before proceeding with dependent work.
For Separate implementation and tests, close the judge's Design assignment at clearance. Verify implementation through the independent executable tests and coordinator checks. Resume the judge when the approved Design contract or its supporting evidence changes, with the affected Design passages and relevant evidence as the review target. For Combined implementation and tests, review the completed implementation where required. Apply any additional review requested by the user at its specified boundary.

Run the independent suite and the project's required checks on the integrated result. Use the handoff and successful checks as the evidence for their covered outcomes. For a coverage gap, choose the smallest existing check or direct observation that can resolve it. If lasting coverage is needed, extend the relevant suite for that gap. Reopen the test assignment when a new outcome requires independent derivation.
When project instructions name a test harness or missing or unusable test infrastructure blocks required verification, follow [project harness](../../references/workflow/verification.md#project-harness) and resume verification with the returned commands and evidence.
Proceed from that reply or report. Ask for a specific missing fact first; inspect the relevant session excerpt only if conflicting or missing evidence still prevents a decision.
