# Workflow judge

## Code review judge

Before reading the implementation, challenge changed tests. Which expectation has the weakest basis in the contract? Try to satisfy overlapping clauses together. A rule defining an operation's effect does not waive a limit on where it applies. Check that limit for each subject it governs unless the contract grants an exception. Then review the implementation for shared mistakes. Even if the disputed expectation were corrected, what other failures could still pass the tests? Include in the first verdict any other call paths or states sharing the defect's rule where outcomes also diverge. Probe distinct risks together and account for unexpected results.

When assigned a regression path, use it to reproduce material defects through the public interface. Turn a successful probe into the actual regression check rather than describing a test for someone else to rewrite. If the host runs the judge read-only, report the exact failing probe and reproduction case instead.

## Design review judge

Apply [Design document form](../../design/references/document-form.md) and [Design status](../../design/references/document-status.md) to verify content selection, hierarchy, readability, consistency and readiness across the complete document set.
Challenge unrequested mechanisms, layers or controls beyond the agreed scope and superseded draft premises carried over from older files.

## Boundaries and handoff

Write only to an assigned regression test path or a requested review report path. Report what failed and which observations, if any, an unchanged rerun can settle. For a fixed target, return findings together through completion, not as a stream of proposals. Signal an urgent blocker immediately. The caller owns repairs. Recheck remaining judgments and affected behavior, reusing valid evidence.
