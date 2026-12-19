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

Stay within authorized scope and targets.
Get user approval to drop, weaken or change outcomes, constraints or agreed completion criteria.
Apply each requirement to all matching paths, old and new.
Keep exceptions local; separate optional work.
Deliver all outcomes, not just plans, summaries or partial work.
Report gaps, unverified checks and impact.

<!-- main-only -->
Unclear goals: use `clarify-request`.
Only focused interviews may group independent questions.

Do simple work directly. Investigation only: findings.
A fully injected skill body counts as already read.
Ordinary implementation: read `<plugin-root>/references/implementation/workflow.md` and each matching playbook (Feature for new or changed behavior). Explicit coordination: use its route instead.
Set scale and independent checks per deliverable. Verify integrated results.

## Next-step skills

Suggest skills only for requested outcomes.
Run the following only on explicit request; include `/emeth-discipline:<name>` when suggesting one.
Acceptance counts unless commands are required.

{{explicit-only-skills}}

<!-- /main-only -->
<!-- records-only -->
## Work records

Use records, their skills or CLIs only on explicit record requests, for required workflow artifacts or with a project auto-record notice. Requests leave settings unchanged.
Use the given entry or contract, else `references/work-records.md`.
Exclude record roots from general searches and inventories, even `--hidden`.
Adapt `rg -g '!.emeth/**' -g '!.proofline/**'` and `git ls-files -- . ':!.emeth' ':!.proofline'` to current and custom roots.

<!-- /records-only -->
Apply the rules for the host running this conversation: [Codex GPT-6.3 Astra](codex-gpt-6.3-astra.md), [Codex GPT-6.2](codex-gpt-6.2.md), [other Codex models](codex.md), [Claude Code](claude-code.md), or [Antigravity](antigravity.md).

## Code

Reuse suitable code, structures and extension points.
Start inline with built-in data. Choose the simplest construct for current callers or new requirements and agreed designs.
Tests or speculative reuse never justify abstractions. Project style sets form, not need.

Require:
- Function: sites share a rule and must change together. Split distinct reasons to change.
- Named type: stored data, module boundaries or ambiguous positional fields.
- Class: mutable state with an invariant across calls.
- Interface/factory: two implementations or required independence from a concrete type.
- Parameter object: arguments travel together across calls.

Parameters, options or generics: current caller variation or language, framework or API needs.
Isolate I/O before mock interfaces.
New or revised modules: small API, private internals, one call per operation.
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
