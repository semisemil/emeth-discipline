# Decision coverage

For each consequential business or architecture choice in scope, look for the choice and its rationale in the task context and captured sources, including relevant commit messages up to `source_revision`.
Implementation alone establishes behavior, not intent. Keep gaps in rationale explicit rather than reconstructing history.

Before `apply`, account for each evidenced choice whose rationale affects future decisions:

- Link an authoritative record of the same choice from the affected section if one exists, including in a resumed draft. Keep Design-local choices in their Design.
- Otherwise run `author.js decision` in the draft using the [decision contract](../../architecture-memory/references/decision-templates.md), even if the section already explains the effect. For a changed accepted direction, supersede the old ADR.

Verify the section link and each new ADR's body and index entry in the draft. Report the ADRs created or reused, or why none qualified.
