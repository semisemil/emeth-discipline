# Independent work

## Requested workflows

- Separate implementation and tests: independent design review before coding and independent public-contract tests.
- Combined: review design, implement, test, then get independent review, optional only for a single component with unchanged public contracts and fully verified results, unless required.

At design checkpoints get independent review, present decision, impact and tradeoffs and await explicit implementation approval.

## Implementation candidates

Use an isolated experiment if observation settles an implementation choice.
Compare candidates for integration via [ensemble](../ensemble/workflow.md) at the smallest scope needed.

## Selected assignments

Caller owns coupled edits and integration. Assign selected independent roles before solution work.
Use [delegation](../implementation/references/subagents.md) and [review](../ensemble/workflow.md#independent-review). Give each role a distinct agent, the original request, constraints, baseline, owned paths and facts, not theories. Report unmet independence; self-review is no substitute.
Fork from neutral facts before a solution. Start fresh for design review, bias or unavailable resumption.

- Test assignment `lite_test_author` (Claude Code: Agent description): run `node "<plugin-root>/skills/get-it-done/scripts/guide.js" role lite_test_author`. Publish executable baseline tests without seeing or running the candidate.
- Judge: fork to wait immediately for the ready notice without reading files, or start fresh when ready. Reserve a distinct test path for findings in scope.

Preserve original cases through the first run. Hand off a fixed integrated target once the applicable build, focused checks and review prerequisites pass. Defer costly checks only if independent review does not need them and likely repairs would invalidate them.
Ready notice: existing test paths, target and evidence links, working verification command, directory, required environment and proven edit methods if needed, not a diagnosis.

Judge: only after the ready notice, first run `node "<plugin-root>/skills/get-it-done/scripts/guide.js" role judge --tests <paths>` alone. No files: `role judge` and equivalent evidence. Assess the contract, pre-change consumer guarantees and suspect assertions before seeing implementation or results. Then inspect the fixed target. Unauthorized loss is a regression even if the request omits it.

During review keep the target stable and finish all remaining nondeferred mandatory checks on it. Wait for the combined verdict via the host rather than running a parallel investigation or reacting to partial results. Act on blockers immediately.
Send material disputes as open questions with cases and sources even after fixes.

Reopen `lite_test_author` if new evidence or changed expectations require independent judgment about cases or expected outcomes. Share only new facts and constraints.

Group repairs. Replay affected checks and the judge's unchanged regression cases on the repaired target. A fail then pass closes only behavior the judge marked mechanical. For changed assumptions, expectations or checks, other affected behavior, unresolved issues or required rechecks, reopen review with the same judge and supply the delta. A sound counterexample blocks clearance even without reproduction.
