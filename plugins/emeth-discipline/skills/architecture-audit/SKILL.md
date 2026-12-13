---
name: architecture-audit
description: "Explicit request only: prioritize structural fixes or manage project design preferences."
when_to_use: "The user selects an architecture audit or its project settings."
disable-model-invocation: true
---

# Architecture Audit

For settings alone, follow [project preferences](references/preferences.md) and end there. For an audit, apply existing `.emeth/architecture.md` choices and constraints ahead of defaults. Start from the user's pain point or representative current paths. Follow real callers to outcomes, accounting for contracts and prior decisions. Without code, explain tradeoffs against the project's goals rather than claiming defects.

If no preferences are known, [offer a direction](references/preferences.md) grounded in those findings. Respect a prior refusal and continue without requiring setup.

## Find friction

Default to deep modules: useful behavior behind little caller knowledge. What must people and agents reconstruct to understand, change or verify one behavior? Trace scattered rules, hidden ordering and failure handling. Would changing the boundary remove that burden or just move it? Preserve responsibilities such as compatibility and independent reasons to change.

Use maintenance history, reported experience or an anticipated change only when it can change the diagnosis or priority. Co-change is a clue, not proof. Compare how a relevant change would propagate before and after; distinguish observations from estimates. No separate simulation or implementation experiment.

## Recommend

For each supported candidate, connect code locations and a concrete difficulty to the proposed shift in responsibility, contracts to preserve and expected effect. Judge separately:

- **Severity:** who is affected, how and how far the risk spreads.
- **Investment value:** how often the problem matters and likely relief versus change cost and regression risk, compared with doing nothing.

Explain priority or why to leave the structure alone. End with candidates and directions, not detailed interfaces or edits. Return any already requested design or refactor to the caller with the evidence.
