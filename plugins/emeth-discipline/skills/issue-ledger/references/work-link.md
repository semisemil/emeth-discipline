# Linked work

Linked Issues are the target `PL-*` items and each document's `related_issues`.
Check known links with `show`; if no link exists, find or register the matching Issue via [Record](../SKILL.md#record).
If a named Issue does not exist, pause that link and state change and clarify the needed decision.
When continuing the same goal as a completed Issue, reopen the Issue first before linking.
For a cancelled or superseded Issue, check its stopped scope or replacement target to select the active Issue for this request.
Continue authorized work that does not depend on the pending link.

Save the Issue ID into the Design or legacy Plan/Spec `related_issues` first, then link the Issue.
When updating evidence and progress at the same boundary, include `link_work` in `update`'s `batch.operations`, placed before any final state change:

```json
{"type":"link_work","work":{"kind":"design","id":"DESIGN-0001","location":".emeth/designs/DESIGN-0001-example/DESIGN.md"}}
```

`update` validates every document backlink, evidence entry and final state before saving once; on failure, the original Issue bytes stay intact.
For link-only changes, `link-work` can be used directly and returns `no-op` on unchanged inputs. See `link-work --help` for options and [v2-operations.md — CLI](v2-operations.md#cli) for batch update contracts.

Implementation linked to a Design or legacy Spec follows that document's contract. If the request diverges from the contract, align it through `design`. Unlinked implementation proceeds within the request's authorized scope, reusing established evidence.
After initial Issue registration, short single-conversation changes can save the document link and final progress together with verification results; save earlier for review, dependent work, material progress or handoff.

Judge resolution from the evidence contract after final verification, keeping the Issue active while any criterion remains unmet. Link split plans to their Design, update only matching milestones, and keep independent deliverables separate per [Boundaries](../SKILL.md#boundaries).
