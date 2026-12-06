---
name: review
description: "Review requirements, designs, implementations, documents and UI, or perform structural refactors with proof of preserved behavior (refactor-proof) and source-equivalent ports (exact-port)."
when_to_use: "Requested assessment of requirements, designs, code, documents or UI, or authorized behavior-preserving refactors and source-equivalent ports."
---

# Review

Use [requirements and counterexamples](references/requirements.md) to establish whether required outcomes hold.
Use [quality guidance](references/quality/workflow.md) for the specific code, document or UI risks in scope.
Ordinary feature implementation follows the shared rules without invoking review.

When authorized to change the structure, perform the refactor and apply [structural proof](../../references/refactor-proof/workflow.md).
When authorized to port behavior, implement the target and verify it by [source comparison](../../references/exact-port/workflow.md).
For review-only requests, assess the supplied result against the applicable contract without changing files.

Return material findings with their evidence, impact and remaining uncertainty.
When a workflow requires independent review, retain its separate reviewer and timing; reviewing without candidate generation is valid.
A direct review ends with its findings; an authorized implementation workflow resolves findings and obtains the required re-review.
Choose useful follow-up work from the findings rather than offering a fixed menu.
