# Architecture memory document form

This specification governs Architecture Memory authoring across all hosts and models. Follow it alongside [record-format.md](record-format.md) whenever creating, updating, or reorganizing documents.

## Select architectural knowledge

What would a maintainer misunderstand or change incorrectly without this information?
Compare the affected sections with the agreements and evidence in scope, not just the final implementation. Preserve the constraints, conditions and exceptions that determine responsibilities, interactions or valid outcomes.

Apply the same test to existing prose. If an implementation detail can change without changing the architectural answer, leave it in the source and link there when useful. Keep exact values when they define a contract or explain a decision, not merely because the code sets them.

## Place content by role

| Document | Role and splitting criterion |
| --- | --- |
| `01-system-context.md` | System purpose, actors (`PER`), system (`SYS`), external systems (`EXT`), and host or external boundaries. |
| `02-containers.md` | Runtime and storage containers (`CNT`), top-level ownership, and container relationships (C4 L2 overview). |
| `components/<container>-<slug>.md` | Detailed internal responsibilities, contracts, or risk boundaries of a container when L2 overview cannot explain them without crowding `02-containers.md`. Create multiple slugged L3 documents per container when distinct subsystems need separate homes. |
| `04-context.md` (or `context/<slug>.md`) | Durable domain meanings, operating conditions, quality criteria, and premises that code alone does not establish. Link owning container or component sections instead of repeating runtime mechanics. |
| `decisions/ADR-xxxx-<slug>.md` | Explicit architectural or business choices whose rationale, tradeoffs, and considered alternatives matter for future decisions. Do not fabricate historical ADRs from code diffs alone. |

For each consequential choice, separate its current effect from why it was chosen. Keep the effect and a link in the responsible section. A description of behavior or background does not replace a decision record.
Follow the [decision contract](decision-templates.md) even when the effect is already documented. Verify that the link resolves to the choice, its rationale and the reasons for rejecting alternatives actually considered. Check new ADRs in the decision index.

## Re-synthesize current state

Treat each `current` section as a standalone current-state reference, not an append-only edit log.
When revising a section, integrate the change into the existing statement and replace superseded behavior, names, and paths.
Preserve still-valid conditions, exceptions, scope limits, and attribution without appending chronological edit tails or superseded-history paragraphs.
Keep provenance and navigation links compact and separate from behavioral claims.

## Structure each section for retrieval

Lead with the owning boundary, responsibility, or core invariant so a partial `lookup` answers directly.
Use tables for parallel contracts, modes, roles, or owners; add Mermaid only when evidenced relationships or flows are clearer visually than in prose.
Use level-3 subheadings only when one section legitimately covers distinct facets.
Wrap repository paths, commands, flags, and identifiers in inline code spans, and write navigation references as standard relative Markdown links.

Keep required `links` strictly limited to prerequisites whose omission would change meaning or cause a wrong action, as defined in [record-format.md](record-format.md).
Do not create thin `current` wrapper sections whose only purpose is forwarding lookups via required `links`.

## Move and consolidate cleanly

Move a continuing topic with `author.js reorganize`: stable IDs follow the section; unannotated sections receive a stable ID.
Preserve scope and caveats inherited from the source preamble and update relative links inside the section and links to its old location.
If an accepted ADR's `Current document` header still points to the old file, update that pointer through [patching.md](patching.md) without changing the ADR body.
Reserve `historical` redirects for consolidating multiple IDs into a surviving owner, keeping redirects grouped at the end of the document rather than interleaved with active sections.

## Verify mechanical hygiene

Run `memory.js check` (or inspect `workflow.js apply` output) after authoring changes and fix genuine broken relative links, `#anchor` mismatches, and stale `paths` on `current` sections.
Warnings are non-blocking; evaluate retrieval cost with `memory.js inspect` and representative queries rather than chasing arbitrary section counts.
