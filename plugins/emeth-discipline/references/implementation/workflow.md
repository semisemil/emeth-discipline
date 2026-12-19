# Implementation

Use the original task, accepted requirements and settled design as the implementation contract.
A saved Design is required only when the user or calling workflow requires that document.
For a supplied Design ID, resolve its overview and detailed documents with:

```text
node <plugin-root>/dashboard/records/development-contracts.js --project-root <project> --id <DESIGN-ID> --format paths
```

For source-equivalent ports, use [source equivalence](../exact-port/workflow.md).
For structural refactors, use [structural proof](../refactor-proof/workflow.md).
Apply [code-writing guidance](../../skills/review/references/quality/references/code.md) while implementing.

## Implementation workflow

The coordinator owns coupled changes, integration and verification on the real artifact. Preserve requested procedures, independent roles, checkpoints and project checks.
Use the first relevant reads to identify the affected behavior, what must stay true and which decisions still need evidence. Reuse valid decisions and checks. Choose design work per open decision and verification per outcome, not one package for the task.
When integration is the main uncertainty, verify the smallest real end-to-end path across the affected boundary before expanding it.

**Decisions.** Apply settled patterns and make low-impact local choices directly. Settle shared boundaries before dependent edits. Compare independent designs when requested or when a different framing of an open problem could materially improve the result, even if only one approach is apparent. Independently review a decision before dependent work when a mistaken premise or omission would undermine important outcomes or be costly to undo. A single viable design can still need review.
Keep a persistent Design for required records, approval history or decisions that must survive the current context. Otherwise share the exact decision and its basis where needed.

**Evidence.** Reuse checks that distinguish required outcomes from plausible mistakes. Verify directly when the relevant cases and expectations follow unambiguously from the contract. Assign independent tests when choosing what to exercise or what to expect requires judgment that could repeat the implementer's assumptions. Independently review the integrated result when a material misunderstanding or omission could survive those checks. Use both when each adds distinct evidence or when required.

Where interpretations differ, find a case where they predict different results. Resolve it from the original requirements and applicable contracts, not the proposed design or a new test. Ask only for a necessary user decision and continue independent work.

### Applying the decisions

Honor explicit workflow choices. For an explicitly requested Separate implementation and tests workflow, independently review the design before implementing and assign independent public-contract tests. For explicitly requested Combined implementation and tests, the coordinator reviews the design, implements and tests, then obtains independent implementation review. That last review is optional only for a single component with unchanged public contracts and fully verified results, unless required.

Use [Blueprint](references/blueprint.md) for open structure and [independent review](../ensemble/workflow.md#independent-review) at the selected boundaries.
For a persistent Design use [Design documents](../../skills/design/references/documents.md) and the [revision guide](../../skills/design/references/document-editing.md). Maintain other related Designs only when requested or automatic work records are enabled.
Use [delegation and host tools](references/subagents.md) for role settings and [implementation prompt](../pstack/implementation-prompt.md) for independent test assignments.
Keep reproduction, preservation and delivery checks from the applicable playbook. Verify the integrated result; reopen only decisions, reviews and checks affected by changed evidence.

### Implementation candidates

Optionally use [ensemble workflow](../ensemble/workflow.md) to compare the smallest useful scope of actual implementation candidates when the comparison can resolve a remaining implementation choice.
Use [implementation prompt](../pstack/implementation-prompt.md) for candidate assignments under the accepted contract.
Use an isolated experiment when only an observation is needed to decide; implementation candidates supply code intended for integration.

## Principles

Consult guidance only when a decision remains open and the matching symptom occurs:

- A refactor needs speculative abstractions to justify its size: [Laziness protocol](../pstack/guidance/laziness-protocol.md).
- Validation is duplicated across trusted code or rejects different inputs at different boundaries: [Boundary discipline](../pstack/guidance/boundary-discipline.md).
- Retrying after partial completion can duplicate effects: [Make operations idempotent](../pstack/guidance/make-operations-idempotent.md).
- Concurrent writers overwrite independent changes to the same object: [Separate before serializing shared state](../pstack/guidance/separate-before-serializing-shared-state.md).
- A workaround suppresses the symptom but the cause is still unknown: [Fix root causes](../pstack/guidance/fix-root-causes.md).
- Checks pass without exercising the claimed user-visible result: [Prove it works](../pstack/guidance/prove-it-works.md).

In test and verification scripts, express the expected observation in the assertion or log rather than a phase-narrating comment.

## Playbooks

Select the playbook for the requested behavior and read its steps.
Track the current stage, remaining dependencies and completion evidence in the host's task plan.

A large or cross-cutting effort (a migration across many call sites, an ambitious multi-part change), or work the user steps away from to trust later, routes to the [large-change playbook](references/large-change.md) even when a narrower playbook like Feature fits. Use the [large-change playbook](references/large-change.md) whenever no bundled playbook fits. It designs a bespoke, rigorous playbook for the task.

- [Bug Fix](references/playbooks/bug-fix.md). A reported defect to reproduce, root-cause, and fix with runtime evidence.
- [Feature](references/playbooks/feature.md). New or changed behavior, built from a named data shape.
- [Refactoring](references/playbooks/refactoring.md). A behavior-preserving change to structure or shape (rename, extract, inline, dedupe, move).

User-facing output follows the user's language.

## Handoff and work context

Pass original requirements and the factual baseline by reference with the role assignment. Supply exact text directly when not otherwise available. Extend the grounding with source ranges needed to answer a new question; reuse the evidence while its sources and conditions remain unchanged.

Use the [delegated-work instructions](../delegated-work.md) without replacing a role's required prompt, artifact, findings or verification.

For versioned reads, work-boundary checkpoints or recovery after compaction, read [Work context](references/work-context.md).

## Internal references

The playbooks and their called procedures own sequencing.

- [Blueprint](references/blueprint.md).
- [Blast radius](references/impact-analysis.md): Use for requested blast-radius analysis or when a concrete risk outside the changed paths needs investigation before delivery.
- [Regression-test Bug Fix](references/regression-test.md).
- [Challenge](references/challenge.md).
