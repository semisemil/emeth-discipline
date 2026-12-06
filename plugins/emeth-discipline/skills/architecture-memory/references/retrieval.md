# Retrieval details

Run `<plugin-root>/skills/architecture-memory/scripts/memory.js` with Node. Every command needs `--project-root <project>`. Retrieval is local and read-only.

## Selection

`lookup --topic "<subject>" [--topic "<other subject>"]` uses the same lexical ranking as search and reads the first match per topic, including required links and shared constraints. `--limit` sets the match count per topic. `unmatched` lists topics with no match. For a weak or ambiguous match, inspect the candidates with `search`.

`search --query "<domain terms>" [--path <path>]` uses lexical matches, so use the project's vocabulary. Repeat `--path` for multiple owners; paths are literal prefixes, not globs. Follow `next_offset` when the current candidates do not cover an affected responsibility.

Search with `--history` to include ADRs and historical sections. Results identify their `document` and `kind`; ADRs also return `decision.status` and `decision.superseded_by`. An ADR section's `historical` lifecycle describes its decision-time account, not whether the decision is still in force. Missing status remains `unknown`.

To apply a past decision now, read its successors and the current architecture description as well. `decision.superseded_by` contains the successor document ID and its section `ids`, usable with `read --id`; empty `ids` means the referenced document is unavailable and its direction remains unverified. A required historical link can still accompany a current record without history search.

`read --id <ID> [--id <ID>] --revision <search-revision>` returns whole level-2 sections with document preambles, `always` records and required links. A stale revision requires a fresh search.

With no candidates, `read --id @global` reads shared constraints. Make one grounded reformulation if needed, then resolve remaining task-critical facts from code or the user.

## Reuse and bounds

For maintenance, `inspect [--id <ID>] [--path <path>]` lists sections by required retrieval size, with their registered `document` ID, `section_chars`, `preamble_chars`, `read_chars`, `required_count` and direct incoming `required_by` IDs.
It includes historical sections; repeat selectors to cover related owners.
Sizes are JavaScript string lengths in UTF-16 code units, including routing metadata.
`read_chars` includes the selected section, all required links, active `always` sections and each participating document's preamble once, without receipt reuse or response envelopes.
It is not a token count or a per-page byte size.
Use `--limit`, `--offset`, `--max-chars` and the first page's `--revision` for bounded inspection.

For `complete: false`, continue with the same IDs or lookup topics and options, the original `--seen` set and `--cursor <next_cursor>`; do not accumulate receipts for pages of one read. Keep preceding pages in context until completion. The cursor is valid only for the same corpus and selection.

`--max-chars` sets the per-response limit. For a single larger section, inspect its exact source range with shared preamble and prerequisites. If the section and its prerequisites exceed the working context, leave the affected decision unresolved.

## Legacy and failures

Unannotated sections use temporary `document-id@line` IDs. Add stable routing under [record-format.md](record-format.md) only when maintaining them.

`check` validates registration and section structure and reports non-blocking `warnings` for broken relative Markdown links, `#anchor` heading mismatches, and missing `paths` on `current` sections; factual accuracy remains separate. Treat invalid registration as a retrieval failure. If the helper is unavailable, inspect the manifest and relevant source sections with their shared preambles and prerequisites.
