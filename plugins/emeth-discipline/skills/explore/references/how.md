# How

Explore the codebase to explain how it works or return findings for design.
For user-facing explanations, build a working mental model for a senior engineer onboarding onto a subsystem.
The calling conversation owns the explanation or design evidence and checks the decisive source locations.

## 1. Assess complexity

If the scope is ambiguous, state your interpretation and explore. The user can redirect.

Explore directly in the calling conversation by default. Targeted searches and file reads handle most questions in the calling conversation even when the answer spans several files.

- **Direct** (questions answerable with targeted searches and reads in the calling conversation, including single modules, narrow flows, or cross-file traces of bounded size): explore and answer in the calling conversation. Go to step 4.
- **Delegated** (genuinely independent areas such as separate services, distinct subsystems, or broad codebase sweeps where parallel research or a separate context window avoids bloating the calling conversation): go to step 2.

When in doubt, take the direct path.

## 2. Explore (complex only)

Keep tightly coupled questions in the calling conversation.
Delegate only independent investigation slices whose parallel research or separate context window justifies the extra session.
Inherit the parent model and reasoning effort by default unless the user specifies otherwise. Use the host's read-only exploration subagent (`research` on Antigravity, read-only exploration on Claude Code); if the host has no read-only spawn flag, spawn a general subagent and rely on the role contract's explicit no-write constraint.
Pass the [explorer role contract](how/explorer-prompt.md) by path under `<plugin-root>` along with the question and assigned exploration slice.

## 3. Synthesize (complex only)

Synthesize the available findings in the calling conversation.
Resolve material conflicts against the code and carry the decisive source locations into the result.

## 4. Deliver

- **Design evidence or `teach.md` support:** return synthesized findings, decisive source locations and unresolved limits concisely without loading the onboarding walkthrough template.
- **Narrow direct question:** answer directly from checked findings and conversation context.
- **Full user-facing subsystem walkthrough:** apply the [explanation output contract](how/explainer-prompt.md).
