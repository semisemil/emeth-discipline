# Independent work

## Requested workflows

- **Separate implementation and tests:** Obtain independent design review before implementing and assign independent public-contract tests.
- **Combined implementation and tests:** The coordinator reviews the design, implements and tests, then obtains independent implementation review. That final review is optional only for a single component with unchanged public contracts and fully verified results, unless required.

At a requested design checkpoint, obtain independent review, present the decision, effects and tradeoffs and await explicit implementation approval.

## Implementation candidates

Use an isolated experiment when an observation can settle an implementation choice.
To compare actual candidates for integration, use [ensemble](../ensemble/workflow.md) on the smallest scope that resolves the choice.

## Selected assignments

The calling conversation owns coupled edits and integration.
Assign selected independent roles before solution work.
Use [delegation settings](../implementation/references/subagents.md) and [independent review](../ensemble/workflow.md#independent-review) for selected roles. Give each a distinct agent, the original request, accepted constraints, baseline and owned paths. Pass artifacts and observations, not the owner's interpretations or suspected defects. Report unmet independence rather than substituting self-review.

Fork from neutral facts before choosing a solution, or start fresh if history could bias a role or the host cannot resume it. Use a fresh judge for design review.

- Independent tests: Name the assignment `lite_test_author` (Claude Code: Agent description). Have the author run `node "<plugin-root>/skills/get-it-done/scripts/guide.js" role lite_test_author` and publish executable tests from the baseline without seeing or running the candidate.
- Implementation judge: Assign review to a fork that immediately waits for the ready notice, or start fresh when ready. Give the judge this first action **in the assignment**: run `node "<plugin-root>/skills/get-it-done/scripts/guide.js" role judge --tests <assigned test paths>` alone. Decide what the contract and pre-change consumer guarantees require and which assertion might be wrong **before** fetching the implementation or results. Treat an unauthorized loss of a guarantee as a regression even if the request omits it. With no suitable files use `role judge` and equivalent evidence. Reserve a distinct test path for executable findings when in scope.

Preserve original cases through the first run. Hand off a fixed integrated target once the applicable build, focused checks and review prerequisites pass. Defer costly checks only if independent review does not need them and likely repairs would invalidate them. Give the judge the test paths and references to the candidate and evidence, not your diagnosis. During review keep the target stable and finish all remaining nondeferred mandatory checks on it. Wait for the combined verdict via the host rather than running a parallel investigation or reacting to partial results. Act immediately on blockers.
Even after a fix, pass each material dispute to the judge as an open question with the distinguishing case and sources, not proposed answers.

Reopen `lite_test_author` if new evidence or changed expectations require independent judgment about cases or expected outcomes. Share updated facts and constraints, not the candidate.

Group repairs. Replay affected checks and the judge's unchanged regression cases on the repaired target. An observed failure followed by a pass closes only the exact behavior the judge designated as mechanically decidable. For changed assumptions, expectations or checks, other affected behavior, unresolved issues or required rechecks, reopen review with the same judge and supply the delta. A supported counterexample blocks clearance even without a runnable reproduction.
