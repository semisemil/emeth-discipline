---
name: review
description: "Review requirements, designs, implementations, documents and UI, or perform structural refactors with proof of preserved behavior (refactor-proof) and source-equivalent ports (exact-port)."
when_to_use: "Requested assessment of requirements, designs, code, documents or UI, or authorized behavior-preserving refactors and source-equivalent ports."
---

# Review

Use [requirements and counterexamples](references/requirements.md) to assess the requested outcomes and affected existing behavior independently.
Use [quality guidance](references/quality/workflow.md) for requested quality assessments or when a specific code, document or UI risk calls for it.
Ordinary feature implementation follows the shared rules without invoking review.

When authorized to change the structure, perform the refactor and apply [structural proof](../../references/refactor-proof/workflow.md).
When authorized to port behavior, implement the target and verify it by [source comparison](../../references/exact-port/workflow.md).
For review-only requests, assess the supplied result against the applicable contract without changing files.

Return a verdict with material findings, their locations, evidence, impact and unresolved limits. A direct review ends with these findings and any follow-up they warrant.
As an independent judge, send an early finding only when it changes work in progress or needs an immediate decision. Otherwise return findings together. The caller coordinates corrections.
On recheck, start with what changed since the last verdict. Reuse unaffected evidence and follow the effects of the correction wherever they could invalidate a conclusion or introduce a new defect.
