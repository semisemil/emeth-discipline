---
name: architecture-audit
description: "Diagnose why code is hard to change, prioritize structural improvements or manage project design preferences."
when_to_use: "The user wants to identify structural problems, decide what to improve first or manage project design preferences."
---

# Architecture Audit

For settings requests, checking or connecting unlinked preferences, or saving a project direction, use [preferences](references/preferences.md); audit only if requested. Apply project constraints and `.emeth/architecture.md` before defaults. Offer to connect unlinked preferences.

Start with the user's difficulty or a representative path from caller to outcome. Respect contracts and prior decisions. Without code, discuss tradeoffs against goals, not defects.

Default to deep modules: useful behavior with little caller knowledge. What must people and agents reconstruct to understand, change or verify one behavior? Would moving scattered rules, ordering or failure handling behind a boundary remove that burden or shift it? Preserve independent reasons to change.

Use maintenance history, reported experience or future changes only if they affect diagnosis or priority. Co-change is a clue, not proof. Compare likely change propagation before and after, without simulations or experimental edits.

For each supported candidate, link locations and observed friction to the responsibility shift, preserved contracts and expected relief. Rank by separating **severity** (who is affected and how far risk spreads) from **value** (frequency and relief versus cost and regression risk). Include doing nothing.

With no known choice or refusal, offer a project direction and explain its tradeoffs plainly. Setup is optional; save only on request using [preferences](references/preferences.md). Stop at recommendations; return any requested design or refactoring to the caller.
