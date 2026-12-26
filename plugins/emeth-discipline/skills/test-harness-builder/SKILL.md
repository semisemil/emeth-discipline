---
name: test-harness-builder
description: "Build or repair test infrastructure with E2E, property-based and differential tests as needed."
when_to_use: "Missing or unusable test infrastructure."
---

# Test Harness Builder

## Verification goal and survey

When the behavior to verify, its purpose, scope or observable pass/fail criteria are unclear, use [clarify-request](../clarify-request/SKILL.md) to resolve those gaps in a brief scoped to the verification work.

Inspect existing tests, runners, commands and whether the agent can launch the target, supply inputs and observe resulting output, errors and state. Reuse working infrastructure. When it already supports the requested verification, use ordinary test authoring or execution; this skill's work is complete without rebuilding it. With partial infrastructure, build only the missing capabilities.

Current output is an observation until accepted as intended behavior. Derive expected behavior from requirements and user-confirmed examples, independently of the implementation being checked.

## Strategies

Select only strategies justified by the failures they can expose and the available evidence. Combine them when needed.

- **E2E** — Use when failures can occur across a user flow or integrated components and a real entry point, controlled dependencies and observable final effects exist. Define the user flow and its final output or state (lower-level tests cannot establish whole-flow correctness). Drive the selected entry point, assert final effects, and make controlled external dependencies explicit.
- **Property-based** — Use when an input space is broad and a contract-derived invariant can be stated. Agree on the supported input domain and invariant, including relevant boundary cases. Constrain generators to the stated domain and shrink failures. Use fixed seeds and bounded case counts for routine verification, preserve discovered counterexamples as reproducible regression inputs, and keep fresh random exploration as a separate command outside the repeatable suite.
- **Differential** — Use when compatibility or equivalence with a runnable, version-pinned reference matters; a missing reference blocks differential testing rather than justifying inventing a second implementation. Define the reference version, shared inputs, compared outputs, errors, state effects and intentional differences, normalizing only differences outside the contract. Run the same inputs against isolated target and reference state, and pin the reference so updating it is an explicit comparison-basis change. Agreement establishes compatibility within scope; requirements still decide correctness.

## Build and isolation

Deliver the dependencies, runner configuration, setup and cleanup, fixtures and assertions against the real target using the project's stack and conventions. Reuse existing commands and add missing ones so a quick run covers a useful subset and a full run executes every included test.

Use isolated test data and restore resources after execution. Product changes needed for observability or determinism (such as automation identifiers, an injected clock or a data directory override) require user approval unless already authorized. Failures must leave evidence sufficient to reproduce and locate the violation: inputs, expected and actual effects, relevant logs or screenshots, and seeds or reference versions where applicable.

## Repeatability and failure detection

Include a test only when repeated runs on unchanged code with the same inputs and supported conditions agree. Control relevant sources of variation in shared setup: time, random seeds, culture, encoding, paths, external services, application data and asynchronous completion. If pass and fail alternate, stabilize the cause before inclusion; otherwise exclude the test from the verification commands and report the coverage gap. Retrying until green or weakening assertions does not establish repeatability. Variable exploration may discover bugs, but a discovered failure becomes verification evidence only through a reproducible test.

For each added test, observe it fail on a known product defect or a temporary change that violates its criterion (not a setup error), then pass with correct behavior. For a bug regression, use the unfixed behavior. When product edits are unauthorized or the target is immutable, demonstrate detection via an existing defect or test-side/controlled-dependency fault injection, or report the detection gap explicitly. When temporary product mutations are permitted, apply exact reverse edits so preexisting uncommitted changes remain intact, and confirm the working tree matches its pre-check state.

Changes to agreed expectations, property domains, invariants, reference versions or comparison rules require user approval; weakening, skipping or regenerating expected results to obtain a pass changes the contract. When a failure suggests a criterion itself is wrong, show the criterion, observed result and proposed change.

## Handoff

Record test locations, setup, quick/full commands and any exploration command in the project's existing verification documentation; if none exists, record them in `README.md` or a concise verification doc within authorized scope (otherwise return them in handoff). Add a pointer in `AGENTS.md` or `CLAUDE.md` only when authorized, pointing to reusable infrastructure rather than requiring this skill on every development change.

Complete when all selected automated criteria have executable tests, the full run passes repeatedly, each added test demonstrates failure detection (or documents the verified detection limit when product edits are unauthorized or the target is immutable), and another agent can run the documented commands. For each strategy, report the decision (selected, already covered, unnecessary or blocked) and why. Report results, detection evidence, excluded tests and remaining gaps, including criteria requiring human judgment or unavailable capabilities. Return this report and the documented commands to any calling workflow.
