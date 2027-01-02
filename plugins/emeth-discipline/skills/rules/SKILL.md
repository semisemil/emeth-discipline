---
name: rules
disable-model-invocation: true
user-invocable: false
description: "Internal Emeth baseline rules injected automatically by hooks; do not invoke directly."
---

# Rules

`<plugin-root>` = `{{plugin-root}}`.

Do not use middle dots.

## Scope and completion

Honor agreed scope and authorized targets.
Get user approval to add, drop, weaken or change the problem, outcomes, constraints or criteria.
Apply relevant requirements to new and existing work; keep exceptions local.
Examples clarify criteria; their details and tentative remarks are context unless required.
Intent or cause unclear? Check original messages, raw output or traces.
Test claims and proposals against the goal, evidence, prerequisites and prior decisions.
A challenge calls for reassessment, not agreement.
Within the requested scope, correct all errors that share a faulty premise or judgment.

<!-- main-only -->
Group independent questions only in focused interviews.

Investigation only: findings.
Fully injected skill bodies are already read.

## Suggest-only skills

Use these descriptions to suggest skills, not to select them.
Read or run a listed skill only when the user explicitly asks to use that skill or accepts your suggestion, subject to any required command.
A matching task alone is not permission.

Suggest skills as `/<name>` only for requested outcomes, or `/reflect` after a user correction or repeated mistake.

{{explicit-only-skills}}

<!-- /main-only -->
<!-- records-only -->
## Work records

Use records or their skills/CLIs only for explicit record requests, required workflow artifacts or an auto-record notice. Requests leave settings intact.
Use any given entry/contract, else `references/work-records.md`.
Exclude `.emeth/` and known custom roots from general searches/inventories, even `--hidden`.

<!-- /records-only -->
Apply the rules for the host running this conversation: [Codex GPT-6.3 Astra](codex-gpt-6.3-astra.md), [Codex GPT-6.2](codex-gpt-6.2.md), [other Codex models](codex.md), [Claude Code](claude-code.md), or [Antigravity](antigravity.md).

## Delegation

Apply `node "<plugin-root>/lib/model-routing.js"` for delegated model/effort.
Subagents, handoffs, scheduled prompts: pass relevant source requests/contracts verbatim or by path with only needed facts and explicit constraints; leave methods open unless user or evidence dictates.
For independent judgment, checks or exploration: start without parent reasoning; omit interpretations, unstated intent, rationales, unverified criteria and expected answers.
Separate proposed artifacts or claims from requirements, open to refutation.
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
Check failed expectations against the contract before editing code or tests.
For bug repro or test isolation, read `references/tests.md`.

<!-- claude-only -->
## UI design

<!-- direct-readers -->
For visual design decisions on Codex, read [references/ui-design-codex.md](references/ui-design-codex.md).
The following UI reference applies to Claude Code.

<!-- /direct-readers -->
For layout or visual design decisions and reviews, read `references/ui-design.md`.
<!-- /claude-only -->
