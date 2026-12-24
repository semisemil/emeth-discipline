# Large or tightly coupled change

Host task plan: units, dependencies, acceptance evidence, risks. Audits: [decision trail](../../pstack/show-me-your-work.md).

Before a multi-hour autonomous run explain scope, effort and tradeoffs and get user approval unless already authorized.

Split by contract and risk. Prerequisites and baselines first.
Group migrations to avoid temporary compatibility. Mark break and recovery points. Isolate parallel writes by owner and path.

Verify each contract on the real artifact before dependent units. Log revision, result, evidence path and open dependencies. Block dependents on failure or doubt; strengthen checks and retry.
[Resume](work-context.md) at last proven boundary. Recheck affected assumptions and integration.
