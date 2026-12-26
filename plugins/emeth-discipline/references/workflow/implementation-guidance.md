# Implementation guidance

## Design

For a supplied Design ID resolve the contract paths with `node "<plugin-root>/dashboard/records/development-contracts.js" --project-root <project> --id <DESIGN-ID> --format paths`.
Use [Design documents](../../skills/design/references/documents.md) and [revisions](../../skills/design/references/document-editing.md) for required records, approval history or decisions that must persist. Maintain related Designs only when requested or automatic records are enabled.

## Risks

For a requested impact analysis or concrete risk beyond the edited paths, use [blast radius](../implementation/references/impact-analysis.md).
Consult guidance only when a decision remains open and the matching symptom occurs:

- A refactor needs speculative abstractions to justify its size: [Laziness protocol](../pstack/guidance/laziness-protocol.md).
- New features keep growing an `if/else` chain or adding booleans that must stay in sync: [Model the domain](../pstack/guidance/model-the-domain.md).
- Statically-typed code relies on casts, optional-field comments or "should never happen" guards for impossible states: [Type system discipline](../pstack/guidance/type-system-discipline.md).
- Building on top of dead weight or obsolete layers: [Subtract before you add](../pstack/guidance/subtract-before-you-add.md).
- Internal callers are keeping a legacy compatibility wrapper alive during a refactor: [Migrate callers then delete legacy APIs](../pstack/guidance/migrate-callers-then-delete-legacy-apis.md).
- A new requirement is being bolted awkwardly onto an existing shape: [Redesign from first principles](../pstack/guidance/redesign-from-first-principles.md).
- Validation is duplicated across trusted code or rejects different inputs at different boundaries: [Boundary discipline](../pstack/guidance/boundary-discipline.md).
- Retrying after partial completion can duplicate effects: [Make operations idempotent](../pstack/guidance/make-operations-idempotent.md).
- Concurrent writers overwrite independent changes to the same object: [Separate before serializing shared state](../pstack/guidance/separate-before-serializing-shared-state.md).
- A workaround suppresses the symptom but the cause is still unknown: [Fix root causes](../pstack/guidance/fix-root-causes.md).
- Two or more fixes sharing one premise have failed the same check: [Attack the premise](../pstack/guidance/attack-the-premise.md).
- Checks pass without exercising the claimed user-visible result: [Prove it works](../pstack/guidance/prove-it-works.md).

In test and verification scripts, express the expected observation in the assertion or log rather than a phase-narrating comment.
