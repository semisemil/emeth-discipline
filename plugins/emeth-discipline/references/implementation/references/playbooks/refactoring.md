### Refactoring

Separate any authorized behavior change from the structural work so the equivalence check has a stable contract. Report unrelated defects separately.

1. Fill contract gaps with [How the code works](../../../../skills/explore/references/how.md). Use [Refactor Proof](../../../refactor-proof/workflow.md#before) to pin public behavior, including failures, before moving structure. Type checking and lint are not a pin.
   Before merging paths, compare eager and conditional reads. If a read can throw or have effects, pin its order and failure behavior with a probe such as a throwing getter on a short-circuited branch. Preserve differences at caller boundaries.
2. Identify the responsibility, dependency or state flow that should change. Compare the same reader questions before and after: how many layers must a reader trace and what state must they remember? See [reader load](../../../pstack/guidance/minimize-reader-load.md) for ambiguous tradeoffs.
3. Subtract unnecessary complexity before introducing new structure. Remove dead paths and redundant decisions first. Add a boundary only for a remaining responsibility or invariant.
4. Keep the pin green across verifiable units. For an API change, migrate all callers before removing the old API in the same wave. Check indirect uses and external consumers; keep compatibility only where required.
5. Prove equivalence on the real artifact against the pin. For broad changes compare outputs under matching conditions. Confirm the intended owners and paths are active.
6. Revert discretionary changes that do not lower reader load. Retain explicitly requested changes and report where they did not reduce that burden.
7. When commit delivery is in scope, sequence subtraction, reshaping and follow-up cleanup in [verifiable units](../../../pstack/guidance/sequence-verifiable-units.md).

Report the structural change, equivalence evidence, reader-load difference and any reversions.
