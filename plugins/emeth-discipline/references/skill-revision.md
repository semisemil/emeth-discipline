# Skill Revision

## Source and cause

For content edits, reuse the caller's contract or read the target skill's SPEC.md (establishing only the boundaries and cases needed for the edit when absent). Skip contract lookup for delivery-only sync or reload.
Identify the durable writable source and the copy the active host loads before editing.
For a defect or inefficiency, isolate or reproduce the failure and identify its cause.
Address the diagnosed cause with the leanest instruction surface: remove, narrow, merge or replace misleading, redundant or over-broad wording before adding new rules, while preserving unrelated output requirements and descriptions.

## Edit and verify

Make any content edits in the durable source. When expected behavior changes, update both the model-independent `SPEC.md` and the affected runtime instructions.
Keep reusable acceptance criteria in `SPEC.md` alongside `SKILL.md`.

- **Delivery:** Check whether the host loads the revised source or a matching installed copy. If it does not, identify what must be synced, reinstalled or reloaded. An overwritten cache edit or an inactive source change is not live.
- **Invocation:** For missed selection, check `disable-model-invocation`, `allow_implicit_invocation`, `description` and `when_to_use` against the intended trigger. When a fresh session is available, exercise representative requests; otherwise report metadata findings and mark live selection unverified.
- **Judgment:** For behavior or judgment changes, compare actual outputs for the failing and unaffected cases with acceptance criteria. If the cases were not run, mark live behavior unverified.

Report what was observed and why each remaining check was not verified. A file edit alone establishes neither live invocation nor improved behavior.
