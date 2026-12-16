### Feature

Identify the requested change at its public entry point. For each acceptance condition, establish the input or prior state, operation and observable result from the request and existing public contracts. Distinguish the changed behavior from what callers must still be able to rely on.

Trace the affected data from its producer through the consuming path. Settle shared data shapes and failure behavior before dependent edits. Implement the smallest complete path through those boundaries.

Exercise the requested interactions on the actual built artifact, including cases where the new behavior could break existing callers. If an internal check passes without reaching the affected consumer, verify the missing effect there. Resolve contested design with [Challenge](../challenge.md) before delivery.

Report the delivered behavior, acceptance evidence and unresolved limits.
