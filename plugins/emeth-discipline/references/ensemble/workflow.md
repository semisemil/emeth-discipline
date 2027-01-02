# Ensemble

## Phase A: Frame

Set one common task from the user's requirements and the current source evidence.
State the artifact and open boundary each candidate owns, with distinct output paths.
Fix the comparison criteria from the task and source evidence before dispatch.
When the calling workflow selects independent exploration, start with two independent candidates. Add candidates only when distinct directions warrant it.
Select their settings through [subagent selection guidance](../implementation/references/subagents.md#subagents).

## Phase B: Fan out

Dispatch all candidates from the common factual baseline, before developing a preferred solution.
Give each assignment its prescribed role prompt, source paths, owned output paths and the host's completion contract.
Use the [host tool mapping](../implementation/references/subagents.md#harness).
The candidates develop their solutions independently.

## Compare and synthesize

If a shared assumption or cost could change the decision, compare a viable approach that avoids it.
Compare the completed candidates against the fixed criteria, then select a base and incorporate useful differences into one coherent artifact.
For a design document, reconstruct the selected architecture using [Design document form](../../skills/design/references/document-form.md) before review.
For an already supplied interface, synthesize its remaining implementation decisions; established behavior stays at its source.
Record the selected base, accepted differences, material rejected proposals and unresolved limits once with the decision.

Apply the [independent review](#independent-review) at its owning boundary.

## Independent review

For implementation, the calling workflow assigns the review's timing and target as defined in [implementation workflow](../implementation/workflow.md#implementation-workflow).
For a design-only request or requested design checkpoint, review the selected design before handing it back or implementing it, including when candidates were not used.
For design documents, apply [Design document form](../../skills/design/references/document-form.md) to review content selection, hierarchy, readability and consistency across the complete document set.
A checkpoint's completed review remains valid while its contract and evidence remain unchanged.

For integration, use a judge forked from the original task before any proposed solution or interpretation, or a fresh judge. For other reviews use a fresh judge. Assign the judge using [delegation settings](../implementation/references/subagents.md#subagents). Give the judge [review](../../skills/review/SKILL.md) and [judge procedure](../../skills/review/references/judge.md) as its role procedure (for Design reviews, include [Design document form](../../skills/design/references/document-form.md) and [Design status](../../skills/design/references/document-status.md)), plus the original requirements, baseline, target revision and relevant evidence by reference or exact text. Keep the owner's preferences and prior analysis out of the assignment.
Include candidate artifacts and comparison criteria when alternatives need comparison. Request a recommended base and decisive differences in that case.
The judge may write a requested review report. Clearance applies to the reviewed target only; a cleared decision does not verify its implementation.

[Validate findings](../findings.md) against the target before adopting the judge's verdict. Have the artifact owner correct material findings. For an assigned executable finding, the judge can delegate confirmation of that exact outcome to an unchanged rerun on the repaired target. Send changed assumptions or tests, uncovered effects, unresolved decisions and any required rechecks to the same judge.
If the contract conflicts or no in-scope correction or new evidence can resolve a finding, stop the review loop and ask the user for the blocking decision; the target remains unapproved.
The calling workflow owns integration, verification and delivery. The judge uses existing evidence and checks open questions.

## Verify

Verify the synthesized artifact against the original requirements and affected existing contracts.
Reuse unchanged evidence and completed checks.
Resolve material failures before treating the artifact as accepted.
Return the selected result or its path, synthesis decision and verification result.
