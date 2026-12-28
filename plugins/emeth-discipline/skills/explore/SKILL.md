---
name: explore
description: "Explain how code works and why it was built that way, teach a subsystem, or show code and architecture graphs."
when_to_use: "Explaining how or why existing code works, teaching a subsystem, or generating code and architecture graphs."
---

# Explore

Select the procedure matching the request:

- **How code works** (behavior, ownership, execution flow or design evidence): [how](references/how.md)
- **Why code is shaped this way** (design rationale, tradeoffs or history): [why](references/why.md)
- **Teach a subsystem or concept** (explanation adapted to the user's question): [teach](references/teach.md)
- **Standalone structure or execution-flow graph/map** (code or architecture visualization; inline prose diagrams stay in `how` or `teach`): [graphs](references/graphs/workflow.md)

When delegating, use `node "<plugin-root>/lib/model-routing.js"` for model and effort settings the user left open.

Distinguish recorded architecture and decisions from current implementation.
For a requested comparison, establish each side independently and explain any mismatch.
Finish with the requested explanation or graph and the evidence limits.
A direct explanation request ends there; recommend further work only when the findings make it useful (for example, reconciling architecture documents with committed changes through [architecture-memory-manage](../architecture-memory-manage/SKILL.md) when evidence confirms document drift).
When contributing to another authorized task, return the findings so that task can continue.
