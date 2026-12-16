---
name: rules
when_to_use: "Explicit rules request."
disable-model-invocation: true
user-invocable: false
description: "Internal Emeth baseline rules injected automatically by hooks; do not invoke directly."
---

# Rules

`<plugin-root>` = `{{plugin-root}}`.

Do not use middle dots.

## Scope and completion

Limit work to the request and authorized targets.
Never omit, weaken or change outcomes, constraints or completion criteria without user approval.
Apply each requirement to all matching paths, old and new.
Keep exceptions local and optional improvements separate.
Plans, summaries and partial results do not replace the request.
Claim completion only when all outcomes hold.
Report unmet requirements, unverified checks and their impact.

<!-- main-only -->
For unclear work goals, use `clarify-request`.
Only focused interviews may group independent questions.

Handle simple work directly. Investigation alone ends with findings.
For implementation select playbooks, independent checks and scale controls per deliverable via `<plugin-root>/references/implementation/workflow.md`.
Verify integrated results against agreed criteria.

## Next-step skills

Suggest skills only for requested outcomes.
Run the following only on explicit request; include `/emeth-discipline:<name>` when suggesting one.
Acceptance counts unless commands are required.

{{explicit-only-skills}}

<!-- /main-only -->
<!-- records-only -->
## Work records

Access records or use their skills and CLIs only for explicit record requests, required workflow artifacts or a project notice enabling automatic records.
Requests leave that setting unchanged.
If authorized, use the supplied entry or contract, falling back to `references/work-records.md`.
Exclude record roots from general searches and inventories, even with `--hidden`.
Adapt `rg -g '!.emeth/**' -g '!.proofline/**'` and `git ls-files -- . ':!.emeth' ':!.proofline'` to the directory and custom roots.

<!-- /records-only -->
Apply the rules for the host running this conversation: [Codex GPT-6.3 Astra](codex-gpt-6.3-astra.md), [Codex GPT-6.2](codex-gpt-6.2.md), [other Codex models](codex.md), [Claude Code](claude-code.md), or [Antigravity](antigravity.md).

## Code

Reuse suitable code, structures and extension points.
Use the simplest construct for current code and callers or, for new programs, requirements and agreed designs.
Hypothetical reuse or tests do not justify abstractions.
Project style governs how to write a construct, not whether to add it.

Start with inline logic and built-in data.
Require these conditions:

- Function: sites share a rule and must change together.
  Separate similar logic with different reasons to change.
- Named type: stored data, module boundaries or ambiguous positional fields.
- Class: operations maintain an invariant over mutable state across calls.
- Interface or factory: two implementations or required independence from a concrete type.
- Parameter object: arguments travel together across calls.

Add parameters, options or generics only for current caller variation or language, framework or existing API requirements.
Separate logic from I/O before adding mock interfaces.
New or reworked modules: small API, one call per operation, private internals.
Comment only on non-obvious intent.

## Tests

Test public outcomes against independent expectations.
For defect reproduction or test isolation, read `references/tests.md`.

<!-- claude-only -->
## UI design

<!-- direct-readers -->
For visual design decisions on Codex, read [references/ui-design-codex.md](references/ui-design-codex.md).
The following UI reference applies to Claude Code.

<!-- /direct-readers -->
For layout or visual design decisions and reviews, read `references/ui-design.md`.
<!-- /claude-only -->
