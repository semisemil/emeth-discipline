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
Every spawn is a general subagent with read-only access. Select the explorer model and reasoning effort through [subagent selection guidance](../../../references/implementation/references/subagents.md#subagents) and use the [host tool mapping](../../../references/implementation/references/subagents.md#harness).
Give each explorer [explorer prompt](how/explorer-prompt.md) and its question.

## 3. Synthesize (complex only)

Synthesize the available findings in the calling conversation.
Resolve material conflicts against the code and carry the decisive source locations into the result.

## 4. Deliver

For a user-facing explanation, answer from the checked findings and the user's conversation context.
For design work, return the synthesized findings, evidence locations and unresolved limits to the calling workflow.

## Output format

Use the output contract in [explainer prompt](how/explainer-prompt.md) for the requested output purpose.
