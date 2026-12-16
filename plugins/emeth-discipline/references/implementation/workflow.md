# Implementation workflow

Carry forward the original request, agreed scope, completion criteria and settled decisions. Investigation or explanation alone ends with findings. For mixed requests, match each deliverable to its own procedure and evidence, including [other outcomes](../workflow/outcome-routing.md). Keep user-selected procedures, checkpoints, independent roles and mandatory checks even when another method fits better.

## Playbooks

Use the matching procedure for each authorized change:

- New or changed behavior: [Feature](references/playbooks/feature.md).
- Correction of a defect: [Bug Fix](references/playbooks/bug-fix.md).
- Structural change preserving behavior: [Refactoring](references/playbooks/refactoring.md).
- No match: tailor a short procedure from the target effect, constraints and an observation that distinguishes success from a plausible miss.

Handle simple work directly. Regardless of type, add [tracking and intermediate verification](references/large-change.md) for large or tightly coupled work. Keep the selected procedures across phases.
Apply [source equivalence](../exact-port/workflow.md) for exact ports and [code guidance](../../skills/review/references/quality/references/code.md) for code changes.

## Decisions

Reuse valid evidence. Apply settled patterns and low-impact local choices directly. Settle shared boundaries before dependent edits. Decide each question separately:

- **Alternatives:** Compare independent designs when requested or when a different framing of an open problem could materially improve the result, even if only one approach is apparent. Use [Blueprint](references/blueprint.md) for open structure.
- **Design review:** Independently review a decision before dependent work when a mistaken premise or omission would undermine important outcomes or be costly to undo. A single viable design can still need review.
- **Independent tests:** Verify directly when cases and expectations follow unambiguously from the contract. Assign independent tests when choosing what to exercise or what to expect requires judgment that could repeat the implementer's assumptions.
- **Implementation review:** Independently review the integrated result when a material misunderstanding or omission could survive those checks. Use both when each adds distinct evidence or when required.

### Applying the decisions

For an explicitly requested Separate implementation and tests workflow, independently review the design before implementing and assign independent public-contract tests. For explicitly requested Combined implementation and tests, the coordinator reviews the design, implements and tests, then obtains independent implementation review. That last review is optional only for a single component with unchanged public contracts and fully verified results, unless required.

For independent assignments follow [role boundaries](../workflow/independent-work.md) before proposing a solution. At a requested design checkpoint use [independent review](../ensemble/workflow.md#independent-review), present the decision and tradeoffs and await implementation approval.
Use [persistent Design](../workflow/implementation-guidance.md#design) for supplied IDs, required records, approval history or decisions that must survive this context.

### Implementation candidates

Use an isolated experiment when an observation can settle an implementation choice. To compare actual candidates for integration, use [ensemble](../ensemble/workflow.md) on the smallest scope that resolves the choice.

## Integration and recovery

The calling conversation owns coupled edits and integration. On resumption recover [work context](references/work-context.md): match completed evidence to artifact versions and conditions, then continue from unresolved dependencies. Reopen only decisions, reviews and checks affected by changed evidence, retaining required rechecks.

For impact analysis or unresolved implementation risks, use [targeted guidance](../workflow/implementation-guidance.md#risks).
Run mandatory checks and selected tests against the integrated target. Follow [project harness](../workflow/verification.md#project-harness) for a specified or blocked harness. Probe interactions and material gaps the checks cannot distinguish. Resolve conflicting predictions against the original contract, correcting unsupported tests as well as code. Complete only from observed results on the real artifact against every original requirement, not worker reports. Report unmet obligations and unverified effects.
