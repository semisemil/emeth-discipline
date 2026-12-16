# Implementation guidance

## Design

For a supplied Design ID resolve the contract paths with `node "<plugin-root>/dashboard/records/development-contracts.js" --project-root <project> --id <DESIGN-ID> --format paths`.
Use [Design documents](../../skills/design/references/documents.md) and [revisions](../../skills/design/references/document-editing.md) for required records, approval history or decisions that must persist. Maintain related Designs only when requested or automatic records are enabled.

## Risks

For a requested impact analysis or concrete risk beyond the edited paths, use [blast radius](../implementation/references/impact-analysis.md).
Consult guidance only when a decision remains open and the matching symptom occurs:

- A refactor needs speculative abstractions to justify its size: [Laziness protocol](../pstack/guidance/laziness-protocol.md).
- Validation is duplicated across trusted code or rejects different inputs at different boundaries: [Boundary discipline](../pstack/guidance/boundary-discipline.md).
- Retrying after partial completion can duplicate effects: [Make operations idempotent](../pstack/guidance/make-operations-idempotent.md).
- Concurrent writers overwrite independent changes to the same object: [Separate before serializing shared state](../pstack/guidance/separate-before-serializing-shared-state.md).
- A workaround suppresses the symptom but the cause is still unknown: [Fix root causes](../pstack/guidance/fix-root-causes.md).
- Checks pass without exercising the claimed user-visible result: [Prove it works](../pstack/guidance/prove-it-works.md).

In test and verification scripts, express the expected observation in the assertion or log rather than a phase-narrating comment.
