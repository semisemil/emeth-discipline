# Code audit

Trace comparable and suspect paths from real callers. In a patch, compare rule and state owners and caller outcomes before and after, including validation, errors, and compatibility.

| Pattern | Confirm when | Keep when |
|---|---|---|
| Bypass or regression | A supported case loses a required result or effect. Show the entry point, condition, and loss. | An agreed change supersedes the behavior, or the separate path meets its caller's contract. |
| Pass-through | An intermediate form has no reader or a wrapper adds no behavior. | It serves a boundary, serialization, ownership, lifetime, or compatibility role. |
| Parallel implementation | A reachable path meets the same contract, or copies of a rule must change together. Cite the rule and paths. | The paths have separate reasons to change or distinct input, timing, error, lifetime, or dependency needs. |
| Unread data | Code, tests, serialization, binding, reflection, and relevant extension points have no reader. | An external consumer, stored format, or public API requires it. |
| Unreachable guard | The API contract or every producer rules out the condition. | Supported input, legacy data, or an extension can reach it, or it asserts a contract. |
| Excess complexity | A construct exceeds the shared Code rules, or a simpler flow meets all contracts, produced cases, and measured needs. Show how it separates coupled responsibilities. | The simpler flow loses a contract, produced case, or measured need. Ask when dropping a produced case requires the user's judgment. |
| Convention drift | Comparable code establishes an applicable owner, layer, form, or order. Show the departure and effect. | A distinct contract, local convention, language version, or framework justifies it. |
