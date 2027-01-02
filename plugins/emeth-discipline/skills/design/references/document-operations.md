# Create

Send UTF-8 Markdown on stdin for a single-file Design, or pass `--input-format documents` with UTF-8 JSON on stdin for a multi-file document set:

```text
node "<plugin-root>/writers/document-writer.js" create --project-root "<absolute-project-root>" --title "<title>" --slug <lowercase-hyphenated-name> --kind <kind> --status <status> --language <BCP-47 tag of the document language, such as ko> [--memory off] [--input-format documents]
```

For `--input-format documents`:

```json
{"body":"<DESIGN.md overview with relative links>","documents":[{"path":"<topic>.md","source":"<absolute path to the completed artifact>"}]}
```

Detailed paths are relative to the Design directory; overview links must reach all members.
Use `source` to copy an existing UTF-8 artifact without rewriting its content, or `body` for new text, with one per entry.
Keep the package's relative links valid at the destination paths.

Kinds are `feature | bug | refactor | exact_port | maintenance`.
Pass `--memory off` when recording in Architecture Memory is prohibited.
Supply `--id DESIGN-NNNN` only when a particular unused ID is required.
To replace a Design or legacy Plan/Spec, add `--supersedes <ID>` for each one; the replaced document then reads as superseded without its own status change.
For explicit issue targets, apply [linked work](../../issue-ledger/references/work-link.md).

# Save results

Create, write, patch, and status responses include `write` status, kind, ID, path, revision, and `snapshot: null`, with registration and architecture document recording results reported separately.
Status responses also include `document_status`; registration and architecture document recording failures retain their error code and message even when saving succeeds.
