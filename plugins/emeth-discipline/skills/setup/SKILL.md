---
name: setup
disable-model-invocation: true
description: "Explicit request only: manage Codex, Claude Code or Antigravity settings."
---

# Global Setup

Use only on explicit request. For Emeth's own preferences use `settings`.
Run `node "<plugin-root>/skills/setup/scripts/setup.js"` with the arguments below.
Use only returned host and item IDs. Never edit host files directly.

## Diagnose and advise

For a new setup, run `inspect --host all --discover` and let the user choose installed hosts.
Honor already specified targets without asking again. Run `inspect --host HOST` only for selected hosts.
Static inspection is read-only and needs no extra model calls, credentials or session dumps.
Offer changes only when the required Emeth components and startup hooks are available.

Use the current conversation to distinguish recommended, optional and observation-only items.
Ask about purpose only if the answer would change the recommendation. Installation is not usage history.
Recommend reducing a confirmed host-provided feature only with actual startup cost evidence, overlap or lack of need, individual control and reversal.
Report evidence and limits. Name-only exposure does not cost a full body; deferred schemas, denied permissions and file counts do not prove persistent token cost.
Leave third-party MCPs, user-installed skills and unrelated plugins alone.

- Codex: offer `codex.prompt` as an alternative to model-specific defaults. It sets the user's top-level `model_instructions_file` to a common lightweight prompt for new conversations. Leave tools, permissions and Emeth Rules unchanged.
  If hook trust is missing or stale, direct the user to review Rules in `/hooks`. Never grant trust. A matching approval (`recorded`) does not prove the hook ran.
  Explain that a profile or caller can override it and resume can keep the earlier prompt. A smaller first request does not guarantee lower cost or equal quality. Replace a custom reference only by explicit choice, never edit the referenced file.
- Claude Code: keep tools by default. Recommend the Emeth main agent without Glob and Grep only when both tools pass replacement and exposure checks.
  Consider manual-only simplify if Emeth handles simplification; retain it for automatic native use. Keep dataviz unless separately chosen: general UI advice cannot replace it.
- Antigravity: keep the default provider. Before offering the experimental agent, compare tools and show the nine missing ACP names and version limits from inspection. Select the separate Paseo provider only for new conversations. Check restart, launch environment, permissions, cancellation, resume, palette and skill attachment separately.

No isolated renderer is available. Report savings as unknown, not zero.

## Apply and recover

Preview `plan --host HOST --select ID ...`. Selections add to existing ones.
Use `--deselect ID ...` to remove specific items and `--replace ID ...` only for chosen conflicts.
Show before and after, user-wide scope, lost features, activation timing and recovery before confirmation.
Confirmed selection is approval. Do not ask twice. Cancellation or no choice means no writes.
Run `apply` with the same arguments and `--expect PLAN_DIGEST`. On drift, replan only the affected choices.

Use `status [--host HOST]` for selections, conflicts, recovery path and maintenance trust.
Distinguish file changes pending a new session, verified new-session behavior and unverified execution.
Identify needed restarts; never change loaded conversations. Do not claim automatic maintenance when unconfirmed.

For requested restoration use `restore --host HOST [--select ID ...]` (all selected items on that host if omitted).
Keep user edits. Offer explicit `--release ID ...` to relinquish their ownership, or restore the installed value before retrying.
If the original Codex instructions are unavailable, keep the current connection until the user recovers the original file.
Report retained files and the reason. Let Setup recheck their contents and references on explicit reselection.
After uninstall use the external manual guide only. Remove references before cleaning unchanged managed files.
