---
name: correct
description: "Investigate recurring project mistakes or prevent a specified incident from recurring. Not for an isolated bug fix or a simple correction."
when_to_use: "Investigating recurring project mistakes or preventing a specified incident from recurring, not an isolated bug fix."
---

# Correct

Start from the current conversation and the specified incidents.
Consult relevant commits, reverts, reviews or workaround notes only for repository-wide pattern discovery or when evidence cannot distinguish causes.
Group incidents by cause, not symptom. A commit, its review and its revert describe one incident.
Confirm recurrence only when two or more independent incidents share a cause. For single-incident prevention, mark recurrence unconfirmed.

Prefer removing the failure by design, then constraining it through types, lint or CI, then detecting the behavior with a test.
If an existing check is faulty or bypassed, repair it or connect it to the actual work path.
At the point of decision, document only what requires human judgment; omit rules already enforced by design or checks.
Reuse working tests; invoke `test-harness-builder` only if the required verification infrastructure is missing or unusable.

For each class, present incident and cause evidence, recurrence status, the proposed prevention mechanism, exact edit target and verification plan.
For judgment-only criteria, include a matching case and an allowed exception in the proposal.
An investigation ends with the proposal. Even for a requested fix, wait for explicit approval of the cause, prevention mechanism and edit targets before editing any file.
Apply only approved changes. For executable prevention, verify on the actual development or CI path that the past mistake fails and valid cases pass.
Report written criteria as guidance, not automated blocking.
Report observed results and why any effect remains unverified.
