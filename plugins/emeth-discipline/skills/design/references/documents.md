# Design documents

For status-only requests, use [document-status.md](document-status.md).

For authorized changes to an existing Design, use [work record guide](../../rules/references/work-records.md).
Use [document-editing.md](document-editing.md) for advanced editing contracts.
Automatic related Design updates are off by default; an existing connection alone does not authorize an update.
An explicit Design request or invoked workflow retains its required document scope.
New Design creation or design exploration follows an explicit design request or a workflow call.

## Develop a Design

Apply [design discussion guidance](../../rules/references/design-discussion.md) while developing a Design and [document-form.md](document-form.md) when writing it.
Reuse settled or caller-selected design choices and valid review evidence without re-running candidate exploration.
When the request asks to decide unresolved design choices, gather missing evidence ([How](../../explore/references/how.md), [Why](../../explore/references/why.md)) and resolve open structural boundaries directly or through [ensemble](../../../references/ensemble/workflow.md) with [Design exploration](../../../references/design-exploration.md) and [candidate prompt](../../../references/implementation/references/blueprint/runner-prompt.md).
For documentation-only requests or choices the user intentionally deferred, record the open decisions and their impact in a `draft` Design without running candidate exploration.
Its selected design forms the Design's implementation contract.
Continue the named Design or one with the same goal; otherwise create one.
Find candidates by affected code paths or topics through [document-editing.md — Find related Designs](document-editing.md#find-related-designs), reusing established discovery coverage.
Use `DESIGN.md` for purpose, scope, and an overview of the change.
Move a necessary subject into a detailed Markdown document in the same directory when it would make the overview harder to understand or use, and link it from `DESIGN.md`.
Deliver the complete document set with valid links.
Keep readiness in metadata only, as defined in [document-status.md](document-status.md).
Save through [document-operations.md](document-operations.md) or [document-editing.md](document-editing.md).
Capture durable project context in project architecture documents through [Architecture Memory](../../architecture-memory/SKILL.md).
Use `--memory off` when recording in those documents is prohibited.
For registration access failures, use [write-access recovery](../../settings/references/sandbox-setup.md).

Report the overview link (`absolute_path` when returned), readiness, and material open matters in the conversation, distinguishing save failures from registration or architecture document recording failures after a successful save.
