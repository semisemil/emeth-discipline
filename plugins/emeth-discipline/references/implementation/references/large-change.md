# Large or tightly coupled change

Host task plan: units, dependencies, acceptance evidence and risks. For audits keep a [decision trail](../../pstack/show-me-your-work.md).

Before a multi-hour autonomous run explain scope, effort and tradeoffs and get user approval unless already authorized.

Split by shared contract and risk. Set prerequisites and baselines first.
Keep migrations together if splitting requires temporary compatibility. Mark break and recovery points. Isolate parallel writes by owner and path.

Verify each contract on the real artifact before dependent units proceed. Log revision, result, evidence path and open dependencies. Failure or uncertainty blocks dependents; fix weak checks and retry.
[Resume](work-context.md) at the last proven boundary. Recheck affected assumptions after fixes. Verify integration.
