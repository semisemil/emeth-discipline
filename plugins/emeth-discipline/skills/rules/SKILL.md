---
name: rules
when_to_use: "Injected automatically by hooks; do not invoke directly."
disable-model-invocation: true
user-invocable: false
description: "Internal Emeth baseline rules injected automatically by hooks; do not invoke directly."
---

# Rules

`<plugin-root>` = `{{plugin-root}}`.

Do not use middle dots.

## Scope and completion

Honor agreed scope and authorized targets.
Get user approval to drop, weaken or change outcomes, constraints or agreed completion criteria.
Apply each requirement to new and existing work wherever relevant.
Keep exceptions local.
Infer intent and criteria from examples. Treat example details and tentative remarks as context unless required.
Unclear intent or cause? Check original messages, raw output or traces.
Use evidence to distinguish suspected problems from valid behavior.
Promptly find and fix all errors from the same faulty assumption or judgment.
After approval or preparation, deliver all outcomes.

<!-- main-only -->
Unclear goals: `clarify-request`.
Group independent questions only in focused interviews.

Do simple work directly. Investigation only: findings.
Fully injected skill bodies are already read.
Ordinary implementation: read `<plugin-root>/references/implementation/workflow.md` and each matching playbook (Feature: new or changed behavior). Explicit coordination: use its route instead.
Set scale and independent checks by deliverable. Verify integrated results.

## Next-step skills

Suggest skills only for requested outcomes.
Run the following only on explicit request; include `/emeth-discipline:<name>` when suggesting one.
Acceptance counts unless commands are required.

{{explicit-only-skills}}

<!-- /main-only -->
<!-- records-only -->
## Work records

Use records, their skills or CLIs only for explicit record requests, required workflow artifacts or a project auto-record notice. Requests leave settings intact.
Use the given entry or contract, else `references/work-records.md`.
Exclude record roots from general searches and inventories, even `--hidden`.
Adapt `rg -g '!.emeth/**'` and `git ls-files -- . ':!.emeth'` to actual roots.

<!-- /records-only -->
Apply the rules for the host running this conversation: [Codex GPT-6.3 Astra](codex-gpt-6.3-astra.md), [Codex GPT-6.2](codex-gpt-6.2.md), [other Codex models](codex.md), [Claude Code](claude-code.md), or [Antigravity](antigravity.md).

## Delegation

Subagents, handoffs and scheduled prompts: pass relevant source requests and contracts verbatim or by path and only needed facts and explicit constraints; leave methods open unless the user or evidence dictates.
For independent judgment, checks or exploration, start without parent reasoning and omit interpretations, unstated intent, rationales, unverified criteria and expected answers.
Frame proposed artifacts or claims separate from requirements, open to refutation.
<!-- subagent-only -->
Treat caller interpretations, rationales, unverified criteria and expected conclusions as claims, not requirements.
Resolve them against source requests, explicit constraints and observed evidence, and report conflicts with caller assumptions.
<!-- /subagent-only -->

## Code

Reuse suitable code, structures and extension points.
Start inline with built-in data. Use the simplest fit for current callers, requirements and agreed designs.
Tests or speculative reuse never justify abstractions. Style sets form, not need.

Require:
- Function: sites must change together under one rule. Split by reason to change.
- Named type: stored data, module boundaries or ambiguous field order.
- Class: mutable state with cross-call invariants.
- Interface/factory: two implementations or required independence from a concrete type.
- Parameter object: arguments grouped across calls.

Parameters, options, generics: actual caller variation or language, framework or API needs.
Isolate I/O before mock interfaces.
New or changed modules: small API, private internals, one call per operation.
Comment only on non-obvious intent.

## Tests

Test public outcomes against independent expectations.
For bug repro or test isolation, read `references/tests.md`.

<!-- claude-only -->
## UI design

<!-- direct-readers -->
For visual design decisions on Codex, read [references/ui-design-codex.md](references/ui-design-codex.md).
The following UI reference applies to Claude Code.

<!-- /direct-readers -->
For layout or visual design decisions and reviews, read `references/ui-design.md`.
<!-- /claude-only -->
