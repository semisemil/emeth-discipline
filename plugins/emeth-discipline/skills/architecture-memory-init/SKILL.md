---
name: architecture-memory-init
when_to_use: "Explicit request only: initialize project architecture documents from an existing codebase."
disable-model-invocation: true
description: Initialize human-readable project architecture documents from an existing codebase.
---

Explicit requests only.
Initialization publishes the managed manifest for automatic connection.

Resolve `<plugin-root>` from this file. Before code or template reads, run:

```text
node <plugin-root>/skills/architecture-memory/scripts/workflow.js init --project-root <project> --language <BCP-47-tag>
```

For `applying`, proceed to `apply`. For `draft`, follow [references/initialization.md](references/initialization.md), reusing its existing draft and evidence. Edit only the returned draft directory. For `current`, proceed to project registration.

```text
node <plugin-root>/skills/architecture-memory/scripts/workflow.js apply --project-root <project>
```

The document stage completes on `applied` or `current`. `apply` validates document structure. For custom roots, conflicts or interrupted work, use [../architecture-memory/references/workflow.md](../architecture-memory/references/workflow.md).

After successful initialization, register the project:

```text
node <plugin-root>/dashboard/register-project.js register --project-root <project>
```

Accept registration `registered` or `no-op` as complete.
For a registration failure reporting `EPERM` or `EACCES`, follow [../settings/references/sandbox-setup.md](../settings/references/sandbox-setup.md).
Report the architecture document root and connection status in the user's language.
Registration failure is separate: keep the architecture documents and report that failure.
