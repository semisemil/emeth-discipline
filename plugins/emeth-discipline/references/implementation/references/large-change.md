# Large or tightly coupled change

Add these controls to the selected procedures. Use the host task plan to track units, dependencies, acceptance evidence and open risks. For an auditable handoff retain the [decision trail](../../pstack/show-me-your-work.md).

## Boundaries

Before a multi-hour autonomous run, explain the scope, effort and tradeoffs and get user approval unless the user has already authorized that run.

Define independently verifiable units around shared contracts and the riskiest unknowns. Identify what must be observed before dependent work can start and capture any needed baseline before changing it. Resolve structural choices with [Blueprint](blueprint.md). Preserve selected independent roles and approval checkpoints.

Keep a coupled migration in one unit when splitting it would require temporary compatibility paths. Mark what can break inside that unit and where it must recover. Parallel work needs distinct ownership and isolated write paths.

## Intermediate verification

At each boundary, check the unit's contract on the real artifact before advancing dependent units. Record the revision, observed result, evidence location and unresolved dependencies as each unit lands. A failed or inconclusive check leaves that dependency open. If the check cannot distinguish success, repair the observation and rerun it.

On interruption use [work context](work-context.md) to recover the last supported boundary. Recheck affected downstream assumptions after repairs. Preserve whole-result checks across units; intermediate evidence alone cannot establish integration.
