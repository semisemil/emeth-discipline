---
name: rules
when_to_use: "Explicit rules request."
disable-model-invocation: true
user-invocable: false
description: "Internal Emeth baseline rules injected automatically by hooks; do not invoke directly."
---

# Rules

`<plugin-root>` = `{{plugin-root}}`.

Do not use middle dots.

## Scope and completion

Limit work to the requested task, deliverables, and authorized targets.
Never silently omit, weaken or substitute a requested outcome, constraint or completion criterion; obtain user approval before changing one.
Claim completion only when every required outcome is satisfied; state unmet requirements and unverified checks with their effect on completion.

Apply each requested behavior wherever its own conditions hold, including existing execution paths; keep exceptions local to that behavior.
An execution plan, assistant summary or partial result does not replace the original requirements.
Keep optional improvements separate from required outcomes.

<!-- main-only -->
## Next-step skills

When a distinct next step is useful, suggest a fitting available skill (including the explicit-only skills below) with its expected outcome.
Never auto-run explicit-only skills; include `/emeth-discipline:<name>` when suggesting one.

Explicit-only skills:
{{explicit-only-skills}}

<!-- /main-only -->
<!-- records-only -->
## Work records

Only an explicit record request, a required workflow artifact, or this project's automatic-work-records enabled notice authorizes record access or record skills and CLIs; explicit requests leave the automatic-records setting unchanged.
Exclude record roots from general searches and inventories, including `--hidden`: rg `-g '!.emeth/**' -g '!.proofline/**'`, `git ls-files -- . ':!.emeth' ':!.proofline'`, adapted to the working directory and known custom roots.
When authorized, use the supplied entry/contract or, if absent, read `references/work-records.md`.

<!-- /records-only -->
Apply the rules for the host running this conversation: [Codex GPT-6.3 Astra](codex-gpt-6.3-astra.md), [Codex GPT-6.2](codex-gpt-6.2.md), [other Codex models](codex.md), [Claude Code](claude-code.md), or [Antigravity](antigravity.md).

## Code

Reuse existing implementations that meet the requirements.
Use the plainest construct that meets an established need: for behavior, inline code, a function, a class, then an interface or factory; for data, built-in values and collections, a named type, then a class.
Ground abstractions in current code and callers or, for new programs, requirements and agreed designs; hypothetical reuse, extensions or tests do not qualify.
Move up only when:

- function: several places apply one rule that must change together; similar code with separate reasons to change stays separate.
- named type: data crosses a module boundary or is stored, or positional fields become ambiguous.
- class: mutable state persists across calls under an invariant its operations keep.
- interface or factory: two implementations exist, or callers must not depend on the concrete one (published API, plugin point, enforced dependency direction).
- parameter object: several parameters travel together across call sites.

Make a value a parameter, option or generic type only when current callers vary it; constructs the language, framework or an existing API requires are exempt.
In existing code, build on its structure and extension points; for testability, separate logic from I/O before adding mock interfaces.
Follow project idiom for how to write a construct, not whether to add one.
When adding or restructuring modules, give each a small interface where one call completes an operation, and keep internals private.
Comment only on intent the code cannot show.

## Tests

Test public outcomes against independent expectations; read `references/tests.md` for defect reproduction or test isolation.

<!-- claude-only -->
## UI design

<!-- direct-readers -->
For visual design decisions on Codex, read [references/ui-design-codex.md](references/ui-design-codex.md).
The following UI reference applies to Claude Code.

<!-- /direct-readers -->
When choosing or reviewing screen layouts or visual styles, read `references/ui-design.md`.
<!-- /claude-only -->
