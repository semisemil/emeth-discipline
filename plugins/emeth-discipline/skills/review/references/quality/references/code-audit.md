# Code audit

Trace comparable and suspect paths from real callers. In a patch, compare rule and state owners and caller outcomes before and after, including validation, errors, and compatibility.
When evaluation changes, compare which inputs are read and when. Probe observable differences such as a read that can throw on one path but is skipped on another.
For user-defined keys, verify that storage preserves identity across write and readback, including names special to the representation.
Identify what would break or cost more without each suspect layer. If uncertain and authorized to simplify, [test removal](../../../../../references/refactor-proof/workflow.md#complete).

| Pattern | Confirm when | Keep when |
|---|---|---|
| Bypass or regression | A supported case loses a required result or effect. Show the entry point, condition, and loss. | An agreed change supersedes the behavior, or the separate path meets its caller's contract. |
| Pass-through | An intermediate form has no reader or a wrapper adds no behavior. | It serves a boundary, serialization, ownership, lifetime, or compatibility role. |
| Unnecessary test | Compare with the remaining suite. Show why removing or merging the case loses no required coverage or meaningful regression detection, or why it rejects a valid implementation. | A requirement or distinct failure justifies the test and its upkeep. Similar assertions can exercise different paths. Preserve useful coverage when replacing brittle checks. |
| Parallel implementation | Name a callable alternative in nearby or shared code that meets the contract, or cite the rule and paths that must change together. | The paths have separate reasons to change or distinct input, timing, error, lifetime, or dependency needs. |
| Symptom patch | A special case compensates for a shared mechanism. Show how changing the responsible rule would remove the workaround for affected callers. | The difference belongs to this caller or the shared behavior is required elsewhere. |
| Redundant state | A second source of truth can be derived from authoritative data at the point of use. | A snapshot, independent lifecycle or demonstrated cost justifies storage. |
| Unread data | Code, tests, serialization, binding, reflection, and relevant extension points have no reader. | An external consumer, stored format, or public API requires it. |
| Wasted work or delay | Show which computation, allocation or I/O is redundant, which independent operations run serially, or what can leave startup or a hot path. | Freshness, ordering, failure semantics or resource limits require it. |
| Excess retention | Trace a long-lived reference or capture that keeps data alive beyond its last use. Identify the smaller state actually needed. | The retained data or its identity is needed throughout that lifetime. |
| Unreachable guard | The API contract or every producer rules out the condition. | Supported input, legacy data, or an extension can reach it, or it asserts a contract. |
| Excess complexity | A construct exceeds the shared Code rules, or a simpler flow meets all contracts, produced cases, and measured needs. Show how it reduces complexity across callers and implementation together. | The change merely shifts complexity across a boundary or loses a contract, produced case, or measured need. Ask when dropping a produced case requires the user's judgment. |
| Convention drift | Comparable code establishes an applicable owner, layer, form, or order. Show the departure and effect. | A distinct contract, local convention, language version, or framework justifies it. |
