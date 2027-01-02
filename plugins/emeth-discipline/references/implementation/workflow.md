# Implementation workflow

Keep the request, agreed scope, completion criteria and decisions.
Honor user-selected procedures, roles, checkpoints and mandatory checks.
Investigation or explanation only: findings.
Do simple work directly. Mixed: choose each deliverable's method and evidence. [Other](../workflow/outcome-routing.md).
After approval or preparation, continue with authorized implementation, verification and delivery.

## Playbooks

As needed, read matching playbooks unless supplied:

- New or changed behavior: [Feature](references/playbooks/feature.md).
- Defect: [Bug Fix](references/playbooks/bug-fix.md).
- Structure only: [Refactoring](references/playbooks/refactoring.md).
- No match: tailor steps; rule out a near miss by observation.

Add [intermediate verification](references/large-change.md) for large or tightly coupled work.
[Exact ports](../exact-port/workflow.md). [Code rules](references/code.md).

## Decisions

Before implementation, set invariants. For required methods or structure, choose separate checks that expose violations even when behavior matches. Test competing interpretations on the smallest case where predictions differ.
For each affected subject independently decide which rules apply. Derive expected outcomes from contract even if code and new tests agree.
If integration is riskiest, first test the smallest real end-to-end path.
Use a [runbook](../workflow/runbook.md) when passing checks could still miss material user-flow failures.
Batch independent reads; keep dependent decisions in order. Reuse valid evidence and status; prefer completion notices to polling.
Reuse proven shell and file-edit methods; adapt failed ones before retrying.
Apply local patterns. Settle shared boundaries before dependent edits. Decide each question separately:

- Compare independent designs on request or if different framing materially helps, even with one option. Open structure: [Blueprint](references/blueprint.md).
- Get independent design review before dependent work if a mistaken premise or omission risks harm or costly rework, even with one viable design.
- Independent tests: have an independent test author derive cases and expectations before edits if either may repeat implementer assumptions; verify directly if contracts and evidence settle both.
- An independent judge reviews the integrated result against contract and preserved behavior if material misunderstanding or omission could survive checks. Use both independent tests and review if required or for distinct evidence.

For required roles, independent work, design checkpoints or competing implementations, [coordinate](../workflow/independent-work.md) before proposing.
[Design](../workflow/implementation-guidance.md#design): IDs, required records, approvals, lasting decisions.

## Integration

When resuming, match evidence to artifact versions and conditions; address unresolved dependencies.
Reopen only decisions, independent roles and checks affected by new evidence, changed expectations or repairs. Keep required rechecks.
[Risks](../workflow/implementation-guidance.md#risks).

Run checks likely to expose consequential defects before broader, more expensive checks when doing so preserves required evidence and review independence.
Run mandatory checks and selected tests on the final integrated target. [Harness](../workflow/verification.md#project-harness).
Only after initial checks on integrated code, run review and architecture-audit, judge or not.
Architecture Memory connected and recording enabled: after the final implementation commit run the [architecture update](../../skills/architecture-memory-manage/references/update/workflow.md) before reporting completion.
Authorized unless user-restricted.
Before claiming completion, resolve open review findings and verify every requested deliverable, including commits and artifacts.
Complete only from observed results on the real integrated artifact against every original requirement, not worker reports.
Report gaps and impact.
