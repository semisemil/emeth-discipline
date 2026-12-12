# Blueprint

## Phase A: Ground the problem

Establish the design goal, accepted constraints and relevant evidence.
Carry evidence locations and decisive observations into design.
Reuse valid evidence and fill the gaps needed for open decisions.
Use [How the code works](../../../skills/explore/references/how.md) to fill evidence gaps about affected behavior, ownership or runtime flow that matter to a design decision, or for a requested architectural explanation.
Use [Why the code is structured this way](../../../skills/explore/references/why.md) when the decision depends on historical reasons that current evidence does not establish.

## Phase B: Sketch

Use the [implementation criteria](../workflow.md#implementation-workflow) to select work for each open boundary.
For candidate comparison, run [ensemble](../../ensemble/workflow.md) with two independent candidates using [the runner prompt](blueprint/runner-prompt.md) and [Design exploration](../../design-exploration.md).
Keep supplied contracts at their source. Compare how the alternatives satisfy them.
Otherwise resolve the open choice directly or reuse a valid decision.
Share the selected boundary, decisive evidence and verification criteria with dependent work. For persistent designs use [Design document form](../../../skills/design/references/document-form.md).
Complete any required [independent review](../../ensemble/workflow.md#independent-review) before dependent implementation.
Screen proposed boundaries against [blueprint/design-red-flags.md](blueprint/design-red-flags.md) when they introduce new ownership or layering.
For a requested full design rationale, use [blueprint/rationale-template.md](blueprint/rationale-template.md).

Proceed to implementation when the user's request or accepted follow-ups authorize it and the selected workflow's required design checks are complete.
For a requested design checkpoint, present the selected design, its material effects and tradeoffs, and wait for explicit approval to implement.
Resolve required user decisions through [design discussion guidance](../../../skills/rules/references/design-discussion.md).
Use [challenge.md](challenge.md) when the contract remains contested.

## Phase C: Implement and revise

Implement against the accepted boundaries under the selected workflow's ownership and verification roles.
A necessary contract change returns to the affected design decision.
A repeated workaround across unrelated code or incompatible state ownership is evidence to reconsider the shape.
Reopen only the decisions invalidated by that evidence, retaining the selected workflow's independent review.
