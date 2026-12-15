---
name: review
description: "Review requirements, designs, implementations, documents and UI; simplify code, perform structural refactors with proof of preserved behavior (refactor-proof) or make source-equivalent ports (exact-port)."
when_to_use: "Requested assessment of requirements, designs, code, documents or UI, or authorized code cleanup, behavior-preserving refactors and source-equivalent ports."
---

# Review

Read the contract first. For simplification alone, limit correctness checks to preserving affected behavior. For disputed outcomes, state the expected result and deciding clause, or what remains open.
Before reading the implementation, challenge changed tests. Which expectation has the weakest basis in the contract? Try to satisfy overlapping clauses together. A rule defining an operation's effect does not waive a limit on where it applies. Check that limit for each subject it governs unless the contract grants an exception. Then review the implementation for shared mistakes. Even if the disputed expectation were corrected, what other failures could still pass the tests? Probe distinct risks together and account for unexpected results.
Use [Tenet](../../references/tenet.md) to assess requested outcomes and affected existing behavior independently. If the caller supplies integrated results, probe what those results could miss. Run complementary checks together. Reuse valid observations rather than repeating the same execution.
Use [quality guidance](references/quality/workflow.md) for quality assessments, code simplification or specific code, document or UI risks.
Ordinary feature implementation follows the shared rules without invoking review.

When authorized to change the structure, perform the refactor and apply [structural proof](../../references/refactor-proof/workflow.md).
When authorized to port behavior, implement the target and verify it by [source comparison](../../references/exact-port/workflow.md).
For review-only requests, assess the supplied result against the applicable contract without changing files.

Return a verdict with material findings, locations, evidence, impact and unresolved limits. A direct review ends there.
As judge, when assigned a regression path, use it to reproduce material defects through the public interface. Turn a successful probe into the actual regression check rather than describing a test for someone else to rewrite. Change only that path. Report what failed and which observations, if any, an unchanged rerun can settle. For a fixed target, return findings together through completion, not as a stream of proposals. Signal an urgent blocker immediately. The caller owns repairs. Recheck remaining judgments and affected behavior, reusing valid evidence.
