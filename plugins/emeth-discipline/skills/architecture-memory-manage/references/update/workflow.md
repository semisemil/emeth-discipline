Use the completed work's context and [architectural significance](../../../architecture-memory/references/document-form.md#select-architectural-knowledge) to judge whether a commit requires documentation. A changed path identifies evidence, not necessarily content to publish.
When document changes are needed, ask whether to update the affected topics unless the user or the [implementation workflow](../../../../references/implementation/workflow.md#integration) has already authorized the update.

Resolve `<workflow>` to `<plugin-root>/skills/architecture-memory/scripts/workflow.js` from this file. Append `--project-root <project>` to each command.

Once authorized, run `node <workflow> update` before code or document reads for the update.
`current` and `ignored` finish without edits; report the unchanged checkpoint. `applying` resumes with `apply`. For `draft`, reuse saved classifications and the returned draft; committed evidence is fixed at `source_revision` even when HEAD or working files change.

Run `changes` for pending paths.
Classify each affected responsibility and premise: boundaries, runtime/storage units, selected components, deployment, integrations, domain meanings, operating conditions, quality constraints and decision artifacts.
Use `source --path <path> --diff` for relevant hunks and `source --path <path>` for captured context.
With a null checkpoint, use the [initialization evidence pass](../initialization/references/initialization.md#evidence-pass) on the captured inventory and reconcile the full baseline.

Locate affected architecture documents with [retrieval guide](../../../architecture-memory/references/retrieval.md).
Read and revise their draft sections through the authoring commands in [recording guide](../../../architecture-memory/references/recording.md) following [document form](../../../architecture-memory/references/document-form.md), re-synthesizing revised `current` sections instead of appending chronology tails and updating `planned` sections the changes realize.
Reconcile sections whose meaning or prerequisites depend on a changed definition, condition or decision, even when their mapped code paths did not change.
Update stable routing paths on renames.
Non-ancestor checkpoints describe snapshot differences, not ordered history.
Complete [decision coverage](../decisions.md) for the affected topics, including decisions whose current effect is already documented.

Persist each classification with `classify --path <path> --effect architecture|none --reason "<short evidence-based reason>"`. Use `--prefix <directory/>` for a known homogeneous group, including both sides of renames; a directory name alone does not establish irrelevance. Remaining paths disappear from subsequent `changes` pages only when classified. Keep unresolved scope pending.

Once the draft reflects every affected responsibility and premise, run `apply`, including when classification requires no document edits.
Leave checkpoint fields to `apply`; it performs the structural check and reports non-blocking `warnings` for broken links, `#anchor` mismatches, and missing current `paths` against the captured snapshot; fix genuine defects if reported.
Preserve document verification fields on partial edits.

For paging, custom roots and failures, read [workflow commands and recovery](../../../architecture-memory/references/workflow.md). Publication completes at `applied`. Report changed topics and checkpoint in the user's language.
