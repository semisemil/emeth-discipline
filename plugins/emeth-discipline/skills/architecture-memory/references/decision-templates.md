# Decision content and lifecycle

Create an ADR for a significant explicit business or architectural choice whose rationale will affect later decisions. Choices local to a Design remain there; link existing authoritative records instead of creating duplicates. Use the `decision` command in [recording.md](recording.md), supplying an optional readable `slug` (`decisions/ADR-xxxx-<slug>.md`), the historical body, and the `current` section reference.

The command requires an existing `current` or `planned` architecture section (not `historical`). Select or create that section using [recording.md — Record placement](recording.md#record-placement). Pass `current: {"id","expected"}` when that section already describes the current effect accurately; supply the full revised body, `confidence`, and `lifecycle` when the decision changes the current effect.

The body explains the choice under the conditions at the time, why meaningful alternatives were rejected, consequences, evidence and applicable reconsideration conditions under [recording.md — Record placement](recording.md#record-placement). Distinguish unknown reasons from established ones. Use level-3 headings where useful; the writer groups the body in one retrievable section. The generated lifecycle keys (`Status`, `Decision date`, `Supersedes`, `Superseded by`, `Current document`) are fixed metadata fields.

Accepted ADR bodies are immutable history except clear typographical corrections. A new accepted direction uses `supersedes`; the writer updates both lifecycle relationships and the decision index while preserving the old body. Other lifecycle-only changes use [patching.md](patching.md).
