# Delegation and host tools

## Subagents

Use the [implementation role prompt](../../pstack/implementation-prompt.md) for separable implementation or verification artifacts inside a playbook step.
The calling conversation runs the playbook and retains coupled implementation and integration.
Routed workflows keep their own roles and role prompts.

Pass the role prompt by path with the assignment's sources and target. For artifact producers, include owned paths and the [delegated-work contract](../../delegated-work.md). Independent judges use the review procedure directly.
Use background execution and keep connected tools available when the role needs them.

**Model selection.** Explicit user settings take precedence over workflow settings and role defaults.
For settings left unspecified by the user or owning workflow, run:

```text
node "<plugin-root>/lib/model-routing.js"
```

Apply the returned guidance through the host's supported model and reasoning arguments, within the user's usage limits.
Report unsupported explicit requirements instead of substituting them.

Review a delegated artifact against its assigned contract and resolve material findings with affected verification.
For ensemble and challenge seats, a second opinion uses the same prompt in an independent context.
Attribute agreement to the independent reviewers.

Keep work in the same session when its parts must coordinate decisions with each other as they progress, or when direct execution answers the question without bloating the calling context.
When a delegate needs context already gathered in the parent conversation and benefits from shared prompt-prefix reuse, prefer the host's native conversation fork mechanism.
For acceptance and independent tests, fork from neutral facts before choices or proposed interpretations, if the host supports continuing that context. Start fresh otherwise and for other independent reviews.
Continue an assignment with its owner when correcting its artifact or reviewing affected corrections.
Pass changed contracts, source paths and stopping conditions with the follow-up.

## Harness

`Read`, `Grep` and `Glob` mean the host's file-reading, content-search and path-search tools. Read-only parameters express the role's write restrictions; when Codex has no such argument, keep that restriction in the assignment prompt.

- **Subagents.** Choose the delegation mechanism from the assignment's context need:
  - **Shared-context fork:** use the host's native fork capability when the delegate must inherit parent conversation context and cache prefix.
  - **Independent session:** when the delegate needs a fresh context without parent history, prefer an independent agent session tool provided by the host or surrounding environment when available and suited to the assignment; otherwise start a fresh subagent through the host's subagent tool without parent history (in Codex, set `fork_turns: "none"`). Give every fresh assignment its prescribed role prompt, self-contained output contract, and the task and grounding by reference or exact text, with any owned output paths.
  - If the host provides no delegation tool, perform feasible checks directly and disclose unmet independence requirements; self-review cannot satisfy them.
- **Questions.** Use the host's structured-question tool, such as `request_user_input_async` in Codex. Without one, ask in chat with numbered options.
- **Completion.** For delegated work, use the host completion mechanism. In Codex, follow the delegated work completion rules for [GPT-6.3 Astra](../../../skills/rules/codex-gpt-6.3-astra.md#delegated-work-completion), [GPT-6.2 models](../../../skills/rules/codex-gpt-6.2.md#delegated-work-completion) or [other models](../../../skills/rules/codex.md#delegated-work-completion).

