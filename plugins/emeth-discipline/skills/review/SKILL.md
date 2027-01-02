---
name: review
description: "Review requirements, designs, code, docs or UI; audit complexity and cleanup, verify refactors (refactor-proof) and ports (exact-port)."
---

# Review

Read the contract first. For simplification alone, limit correctness checks to preserving affected behavior. For disputed outcomes, state the expected result and deciding clause, or what remains open.
Use [Tenet](../../references/tenet.md) to assess requested outcomes and affected existing behavior independently. If the caller supplies integrated results, probe what those results could miss. Run complementary checks together and reuse valid observations rather than repeating the same execution.
Assess [slop](references/quality/references/audit.md) independently of correctness in every review. What could be removed, reused or simplified without losing a needed outcome? Which departures from applicable conventions lack justification? Apply the [code audit](references/quality/references/code-audit.md) to code and tests, and [quality guidance](references/quality/workflow.md) to other artifacts or simplification.
For code changes, inspect the full integrated diff, including tests and new files. Compare with prior behavior and test a plausible failure the initial checks missed. Check requirements and regressions through real callers. For merged paths, compare the original and saved versions on the same distinguishing input through each caller, including failure behavior.
[Validate findings](../../references/findings.md) before reporting or acting on them. Include the deciding case, verification gaps and a distinct slop assessment in every verdict. If no cleanup is warranted, explain why. A known way to violate a required outcome blocks completion.

Route by requested task and write authorization:

- **Fixes or simplification:** edit only when explicitly authorized. Reproduce defects, fix confirmed issues in scope and repeat affected verification.
- **Structural refactor:** when authorized to change structure, refactor and verify via [structural proof](../../references/refactor-proof/workflow.md). For read-only verification of a refactor, check [completion criteria](../../references/refactor-proof/workflow.md#complete) without editing files.
- **Source-equivalent port:** when authorized to port behavior, implement and verify via [source comparison](../../references/exact-port/workflow.md). For read-only verification of a port, check [completion criteria](../../references/exact-port/workflow.md#complete) without editing files.
- **Workflow judge:** follow [judge procedure](references/judge.md).

For review-only requests, assess the supplied result against the applicable contract without changing project files. Return a verdict with material findings, locations, evidence, impact and unresolved limits. A direct review ends there.
