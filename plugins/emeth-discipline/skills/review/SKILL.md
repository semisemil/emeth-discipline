---
name: review
description: "Review requirements, designs, code, documents or UI. Audit complexity, verify structural refactors (refactor-proof) and check source equivalence (exact-port)."
when_to_use: "Review completed changes, assess a requested target or help with authorized cleanup, refactoring or ports."
---

# Review

Read the contract first. For simplification alone, limit correctness checks to preserving affected behavior. For disputed outcomes, state the expected result and deciding clause, or what remains open.
Use [Tenet](../../references/tenet.md) to assess requested outcomes and affected existing behavior independently. If the caller supplies integrated results, probe what those results could miss. Run complementary checks together and reuse valid observations rather than repeating the same execution.
For code changes, inspect the full integrated diff, including new files. Compare with prior behavior and test a plausible failure the initial checks missed. Check requirements and regressions through real callers. Apply [slop checks](references/quality/references/code-audit.md) and [finding criteria](references/quality/references/audit.md). For merged paths, compare the original and saved versions on the same distinguishing input through each caller, including failure behavior.
Return the deciding case and slop assessment to the implementer. The implementer combines both reviews before editing. A known way to violate a required outcome blocks completion. Reproduce it, fix confirmed issues in scope, recheck repairs and repeat affected verification. Report gaps instead of claiming completion without required proof.

Route by requested task and write authorization:

- **Design review:** apply [Design document form](../design/references/document-form.md) and [Design status](../design/references/document-status.md) alongside contract checks.
- **Quality audit or authorized code simplification:** use [quality guidance](references/quality/workflow.md). Edit project files only when simplification or fixes are explicitly authorized.
- **Structural refactor:** when authorized to change structure, refactor and verify via [structural proof](../../references/refactor-proof/workflow.md). For read-only verification of a refactor, check [completion criteria](../../references/refactor-proof/workflow.md#complete) without editing files.
- **Source-equivalent port:** when authorized to port behavior, implement and verify via [source comparison](../../references/exact-port/workflow.md). For read-only verification of a port, check [completion criteria](../../references/exact-port/workflow.md#complete) without editing files.
- **Workflow judge:** follow [judge procedure](references/judge.md).

For review-only requests, assess the supplied result against the applicable contract without changing project files. Return a verdict with material findings, locations, evidence, impact and unresolved limits. A direct review ends there.
