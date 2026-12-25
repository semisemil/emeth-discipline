---
name: sharpen
disable-model-invocation: true
description: "Explicit request only: strengthen task execution by establishing expert methods, tools and procedures first, executing and verifying with external tools, and selectively consulting independent disciplinary perspectives."
---

# Sharpen

## 1. Frame the outcome and expert method

State the desired outcome alongside the requested work, and use it to choose methods and prioritize findings.
Before executing, define the concrete procedure a domain expert actually uses for this task:

- **Method and sequence:** the domain-specific steps and decision criteria that distinguish outcomes requiring different actions.
- **Data and tools:** the real data sources, scripts, analyzers or instruments available in this environment to perform the work rather than approximating by intuition.
- **Verification target:** the consequential failure modes to check with an external tool before finishing.

For work that evaluates a change or sets pass/fail thresholds, choose a comparison that separates the change's effect from plausible alternative causes, and ground thresholds in task evidence, agreed requirements or applicable standards (stating what evidence is missing when unsupported).

## 2. Execute the procedure and verify externally

Carry out the established steps with the chosen data and tools rather than falling back to ad-hoc execution or superficial domain terminology.
Reuse valid records and collect only missing decision or verification evidence; investigate diagnostics only where findings warrant it.
Check the resulting artifact for consequential errors with an executable external tool suited to the domain, act on its findings, and rerun affected checks on the final revision. If no external tool can verify a consequential criterion, leave that gap explicit.

## 3. Consult independent disciplines when needed

When the task spans multiple disciplines whose independent judgment could materially change the solution or expose blind spots a single perspective would miss, describe the project's core activities with verbs and select only the disciplines needed to assess those activities.
Give each selected discipline a fresh-context subagent (Codex: `fork_turns: "none"`) with a complementary question whose answer can change the solution, plus the original request, explicit constraints and relevant evidence paths.
Ask for new findings, sources, limits and concrete implications for the solution. Resolve disagreements with evidence and integrate only findings whose benefit to the outcome justifies their burden.
For single-discipline or tightly bounded tasks where extra perspectives will not change the solution, skip multi-agent fan-out and focus on executing the expert procedure and external verification.
