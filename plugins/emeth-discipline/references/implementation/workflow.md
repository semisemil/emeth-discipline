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

The calling conversation owns design selection, coupled code, integration and final verification.
When a Design document is required, maintain it through [Design revision guide](../../skills/design/references/document-editing.md).
Maintain other related Designs only when explicitly requested or project automatic work records are enabled.
Use the workflow explicitly selected by the user.
Otherwise, after grounding the affected paths, select verification ownership from the behavioral change before design exploration.
Use Separate implementation and tests when the change introduces or changes any of these:

- The interaction between processing stages or policies, including their input dependencies, applicability or required ordering.
- Allowed state transitions, required execution ordering, or effects carried across calls or actors through shared state.
- Compatibility rules across representations or integration boundaries, where new and existing behavior must coexist.

Otherwise, use Combined implementation and tests when requirements and baseline behavior establish the required result and the behavior to preserve.
Fill material evidence gaps before selecting.
Assess the changed relationships and contracts; an existing pipeline or stateful component alone does not select Separate implementation and tests.
Detailed requirements and specified interfaces do not remove these verification conditions.
Keep the selection for the same work contract; reconsider it when new behavioral evidence or accepted requirements change that classification.
Use [Phase B: Sketch](references/blueprint.md#phase-b-sketch) for design candidate selection; candidates do not replace the selected workflow's review or test roles.

Use the selected workflow throughout the task's playbook, retaining its reproduction, behavior-preservation and delivery checks.
Reuse a reviewed Design, candidate artifacts and verification while their contracts and source evidence remain valid.

When delegating work or mapping workflow tools to the host, read [delegation and host tools](references/subagents.md).

For Separate implementation and tests, obtain independent review of the selected design before implementation through [independent review](../ensemble/workflow.md#independent-review).
Have a fresh test author write independent public-contract tests using [implementation prompt](../pstack/implementation-prompt.md).
Supply requirement and baseline source paths, test conventions and distinct owned test paths under that role's input contract.
Implement in parallel, then integrate the tests and resolve failures against their contract basis.

For Combined implementation and tests, implement and test in the calling conversation, then obtain [independent review](../ensemble/workflow.md#independent-review) of the completed implementation, supplying original requirements, source baseline, any candidate artifacts and verification evidence.
Independent review applies even without design candidates, except for a contained change as defined below.
For either workflow, resolve material findings and obtain that judge's review of the affected corrections before delivery.
A contained change in Combined implementation and tests stays inside one component, leaves public contracts unchanged, and has its complete required result verified by existing tests or direct observation; the calling conversation's verification completes its review unless the user or the Design requests an independent review.
Both workflows finish with verification of the complete public result on the real artifact.

### Implementation candidates

Optionally use [ensemble workflow](../ensemble/workflow.md) to compare the smallest useful scope of actual implementation candidates when the comparison can resolve a remaining implementation choice.
Use [implementation prompt](../pstack/implementation-prompt.md) for candidate assignments under the accepted Design.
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

Before fan-out, retain the original task and accepted directives by source path; save their exact text when they exist only in the conversation. Pass those paths and the shared grounding with each role's prescribed prompt. Extend the grounding with source ranges needed to answer a new question; reuse the evidence while its sources and conditions remain unchanged.

Use the [delegated-work instructions](../delegated-work.md) without replacing a role's required prompt, artifact, findings or verification.

For versioned reads, work-boundary checkpoints or recovery after compaction, read [Work context](references/work-context.md).

## Internal references

The playbooks and their called procedures own sequencing.

- [Blueprint](references/blueprint.md).
- [Blast radius](references/impact-analysis.md): Use for requested blast-radius analysis or when a concrete risk outside the changed paths needs investigation before delivery.
- [Regression-test Bug Fix](references/regression-test.md).
- [Challenge](references/challenge.md).
