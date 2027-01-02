# Temporary E2E runbook

Keep a working checklist for this change, not a new project document unless requested.

## Design before pruning

Trace affected user goals from the real entry point to observable outcomes. For each consequential way the flow could fail despite passing individual checks, pair the starting state and action sequence with the result that distinguishes success from that failure. Derive expectations from the agreed behavior, not the implementation. Consider where changing state or operation order changes the expected outcome.

Check affected acceptance criteria against these scenarios and existing evidence. Fill gaps first. Then combine compatible steps and drop redundant observations only when the remaining checks still expose the same failures under the relevant conditions. Keep mandatory checks.

## Execute

Use existing project tools on the integrated target. Capture only what decides the result, reproduces a failure or supplies requested proof. Mark blocked or ambiguous outcomes as unverified and explain the impact.

For authorized fixes, preserve the failing sequence before editing. Apply the [bug-fix procedure](../implementation/references/playbooks/bug-fix.md) with a temporary regression check unless it qualifies for retention below. Replay the sequence and recheck affected flows after repair. Otherwise report the reproduction.
Even on interruption, remove only your temporary probes and restore isolated test state while preserving required evidence.

## What survives

Beyond required tests, extend the existing suite only within scope and only for a lasting contract with meaningful regression risk that existing tests miss. Require stable results, demonstrated detection of the actual violation and maintenance cost justified by the risk. Prefer strengthening an existing case at the cheapest level that still catches the failure. Keep an E2E test only if the full path matters to detection.
