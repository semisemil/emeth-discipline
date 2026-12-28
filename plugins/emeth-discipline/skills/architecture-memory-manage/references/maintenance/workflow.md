# Architecture Memory Maintenance

Reorganize connected documents within the requested topics; preserve the Git checkpoint and verification fields.
For a read-only request, deliver findings and a concrete proposal.
Use [update](../update/workflow.md) for factual reconciliation with code.

## Establish the baseline

Run `node <plugin-root>/skills/architecture-memory/scripts/memory.js inspect --project-root <project>` for section sizes, required reads and incoming required links.
Narrow by repeated `--id` or `--path`; follow `next_offset` with `--offset` and the returned `--revision` only for missing coverage.
Read candidate preambles, sections and prerequisites using [retrieval](../../../architecture-memory/references/retrieval.md).
Use [document form](../../../architecture-memory/references/document-form.md) to select the architectural answers to preserve before measuring retrieval. Distinguish incidental implementation lookups from questions about contracts or decisions. Preserve explicitly requested coverage.

- Fix the workload and weights before choosing edits: use original caller questions, terms and paths, supplementing from the original documents. Cover independent uses, multi-owner questions, mixed terms, broad paths and adjacent uses affected by routing.
- Record each supported answer's scope, conditions, exceptions, evidence limits, rationale and prior failure causes. Record what the first hit answers through its required sections, even when it is not the intended owner.
- Measure search pages to locate **all** owners and their complete reads, counting shared prerequisites once per answer. For a substantial reduction, set a task-specific target for the full workload; metadata cleanup alone is insufficient.

## Reorganize the knowledge

Choose changes by their marginal effect on complete answers, not individual section size.

| Finding | Change |
|---|---|
| Independently useful topics share a section | Split if independent lookups benefit without making supported shared uses harder. |
| Claims or responsibility descriptions repeat | Consolidate only equivalent subjects, scope, qualifications and state; retain authoritative evidence. |
| A large descriptive prerequisite supplies few necessary facts | Keep the exact premises, source and limits with the claim or in a smaller shared owner. |
| A shared policy controls authorization, updates or lifecycle | Compact or split the policy owner and retarget required links. A caller's summary cannot replace the policy read. |
| Routing repeats information | Keep the smallest vocabulary and path scopes that preserve discovery, including broad searches. |

Preserve attribution, modality, confidence, lifecycle and accepted ADR bodies.
Keep IDs with continuing owners; allocate new IDs through the writer.
Keep a broad owner current if it still answers shared uses; replaced owners become historical locations.
Preserve each moved topic's original vocabulary and paths, including broader discovery; keep cross-topic terms on the broad owner and test mixed child terms.
When shortening prose removes search terms, retain necessary terms in routing and verify rank.

Evaluate each incoming required link against its caller's supported uses: preserve both when to act and conditions on the action.
Target the smallest coherent prerequisite; link optional navigation in Markdown and preserve affected heading destinations.
When rationale is buried in current descriptions, link or create the decision record before removing the duplicate explanation. Use `author.js decision` separately from reorganization and refresh affected receipts.
Apply related changes together with `author.js reorganize` under [Batch reorganization](references/batch-reorganization.md), including its recovery and pending init/update draft rules.
Current prerequisites point directly to their destinations; old IDs remain readable.

## Verify and stop

- Repeat the fixed workload with identical terms, paths, result limits and budgets, fresh revisions and no reused receipts on either side. For decision questions include the linked record in the answer and retrieval cost; use `--history` for historical searches. If a read cannot advance, use a workable budget for both. Use `author.js read` in drafts; verify `memory.js search` and `read` after the owning workflow publishes.
- Consume all required pages and compare retrieved preambles and sections with the original claims, including each shortened or moved claim's qualifications and reasons. Phrase matches alone do not establish preservation.
- Verify every original architectural answer remains reachable with the original queries. A formerly sufficient first hit must still supply the necessary current premises or an equally accessible first hit must do so. For rationale moved to an ADR, verify the direct link from that hit. Incidental companion topics need only remain independently reachable; direct IDs and revised queries are supplementary.
- Compare unique answer text, required search/read pages and full lookup size, including routing, repeated metadata, preambles and prerequisites. Verify historical IDs and run `memory.js check`; structural validity does not establish meaning.
- Preserve supported meaning. Assess retrieval cost among correctly placed answers: report the cost of following a required decision link rather than duplicating history to avoid it. Unless the user prioritized a tradeoff, other extra search pages or larger complete lookups are regressions. Report newly supported answers separately.

Stop when the target is met, remaining compatible changes offer negligible gain against it, or a specific preservation or retrieval constraint blocks progress.
Otherwise use the largest remaining complete-answer cost to select the next pass.
Report changed topics, answer support, reachability, first-hit relevance and comparable sizes; explain increases and any unmet target with the measured residual cost or limiting constraint.
Distinguish text size from tokens and isolated examples from general performance.
