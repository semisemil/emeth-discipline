# Architecture decisions

Apply [design discussion guidance](../../../rules/references/design-discussion.md) when working through architecture decisions with the user.
Use [ensemble](../../../../references/ensemble/workflow.md) with [Design exploration](../../../../references/design-exploration.md) and [candidate prompt](../../../../references/implementation/references/blueprint/runner-prompt.md) when multiple viable architectural directions compete, boundaries are hard to reverse, or the user asks to compare alternatives. For choices the user intentionally deferred, record them as open without running candidate exploration. Otherwise develop the architecture directly in the calling conversation.
Connect each choice to the overall structure and behavior, revising affected choices when gaps or conflicts emerge.
Use [Design document form](../document-form.md) to synthesize and present the resulting architecture.
Complete when important in-scope issues are resolved and the structure and behavior form a coherent whole; present the resulting architecture and its completion status.
Record the agreed decisions and structure under [Architecture Memory](../../../architecture-memory/SKILL.md) when its connection and recording conditions allow; when unconnected, finish in conversation without initializing architecture documents unless requested or creating a Design.
