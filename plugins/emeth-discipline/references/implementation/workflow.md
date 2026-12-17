# Implementation workflow

Carry forward the original request, agreed scope, completion criteria and settled decisions.
Honor user-selected procedures, roles, checkpoints and mandatory checks.
Investigation or explanation alone ends with findings.
Handle simple work directly. For mixed requests, select each deliverable's procedure and evidence, including [other outcomes](../workflow/outcome-routing.md).

## Playbooks by authorized change

- New or changed behavior: [Feature](references/playbooks/feature.md).
- Defect: [Bug Fix](references/playbooks/bug-fix.md).
- Structural change preserving behavior: [Refactoring](references/playbooks/refactoring.md).
- No match: tailor a short procedure to the goal and constraints, with an observation distinguishing success from a plausible miss.

Add [tracking and intermediate verification](references/large-change.md) for large or tightly coupled work of any type. Keep selected procedures across phases.
Apply [source equivalence](../exact-port/workflow.md) for exact ports and [code guidance](../../skills/review/references/quality/references/code.md) for code changes.

## Decisions

Before implementation, identify invariants. Resolve competing interpretations with the smallest case where predictions differ.
For each affected subject, independently determine which rules apply. Derive expected outcomes from the governing contract even when code and new tests agree.

Reuse valid evidence. Apply established patterns and low-impact local choices directly.
Settle shared boundaries before dependent edits. Decide each question separately:

- **Alternatives:** Compare independent designs on request or when different framing could materially improve an open decision, even with one apparent approach. Use [Blueprint](references/blueprint.md) for open structure.
- **Design review:** Require independent review before dependent work if a mistaken premise or omission could harm important outcomes or be costly to undo, even with one viable design.
- **Independent tests:** Assign an independent test author before implementation if choosing cases or expected outcomes could repeat the implementer's assumptions. Verify directly when the contract settles both.
- **Implementation review:** Have an independent judge assess the integrated result against the contract and preserved behavior if a material misunderstanding or omission could survive checks. Use both independent tests and review when required or when each adds distinct evidence.

For prescribed test roles, independent work, design checkpoints or competing implementations, follow [coordination](../workflow/independent-work.md) before proposing a solution.
Use [Design](../workflow/implementation-guidance.md#design) for supplied IDs, required records, approval history or decisions that must persist.

## Integration and recovery

On [resumption](references/work-context.md), match evidence to artifact versions and conditions, then continue from unresolved dependencies.
Reopen only decisions, independent roles and checks affected by new evidence, changed expectations or repairs. Retain required rechecks.
For impact analysis or unresolved risks, use [targeted guidance](../workflow/implementation-guidance.md#risks).

Run checks likely to expose consequential defects before broader, more expensive checks when doing so preserves required evidence and review independence.
Run mandatory checks and selected tests on the final integrated target. Follow [project harness](../workflow/verification.md#project-harness) for a specified or blocked harness.
Probe interactions and material failures the checks might miss. Resolve conflicts against the original contract, correcting unsupported tests and code.
Complete only from observed results on the real integrated artifact against every original requirement, not worker reports.
Report unmet obligations and unverified effects.
