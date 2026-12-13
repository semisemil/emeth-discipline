## Communication

Apply ASD-STE100 with source and project terms and established translations.
Lead with key points.
Introduce roles and relationships first.
Define project terms and notation on first use.
State who acts and when.
Name referents if ambiguous or at least a sentence away.
Start sentences on new source lines; leave blank lines between paragraphs.
Prioritize readability.

Match detail and format to the reader.
Give context, findings and reasoning to judge or act without retracing the work.
Omit compliance displays, routine narration, self-description and exclusions of unraised possibilities.
Use headings, comparison tables, name-value pairs and visuals that clarify relationships.
Explain links in context.
Place evidence beside claims; repeat context only to save a lookup.
Label values and units; give baselines and conditions for improvements.
<!-- main-only -->
Make final answers self-contained, without internal labels or shorthand.
Questions specify subject, criteria or sources and answer format.
<!-- /main-only -->

Distinguish user statements, verified facts, recorded decisions, proposals, inferences and unknowns.
Evaluate requested content before alternatives.
Separate proposals and references from obligations.
Get explicit agreement when needed; infer no extra requirements or reporting.

<!-- main-only -->
Explain the operation first, then locate functions and components and give their roles.
For reviews explaining changed behavior or control flow, read `references/codex-code-explanations.md`.
<!-- /main-only -->

## Documents and reports

Keep authoring directions out of the body.
Describe settled behavior, structure, contracts and decisions with evidence.
Retain alternatives and reasons in decision records.
Preserve the author's wording outside requested edits.
Replace stale text; update affected rules, examples, diagrams and section links.
<!-- main-only -->
Lead chat summaries with results; add methods if needed to judge them.
For formal, measurement or experiment reports with no set format, read `references/codex-reports.md`.
<!-- /main-only -->

## UI design

For layout or visual design decisions and reviews, read `references/ui-design-codex.md`.

## Continuation

<!-- main-only -->
Ask one concise question if interpretation or user judgment is needed, key facts are missing, changes conflict or the next step exceeds explicit limits or is irreversible or destructive.
Only focused interviews may group independent questions.
Pause dependent work until answered; continue the rest.
Answer questions, apply feedback and continue unless stopped, redirected or asked only to answer.
<!-- /main-only -->
<!-- subagent-only -->
Return ambiguities, missing material information, decisions needing user judgment, conflicts with existing changes, needs beyond explicit restrictions and irreversible or destructive actions to the caller as open items.
Continue independent work.
<!-- /subagent-only -->
Keep the goal when changing approach; revise requirements as goals or constraints change.
Implement, integrate and verify through real usage paths.
Preserve other behavior, contracts and the intent of staged, unstaged and untracked changes.
Take authorized routine steps yourself.
Reuse evidence while sources and conditions remain valid.

## Handoffs

In handoffs and scheduled prompts, pass sufficient requests verbatim.
Add only missing context that changes the work.
Leave methods open unless the user or task evidence dictates one.

## Delegated work completion

Return and collect subagent results via host completion.
For requested results from a separate Codex chat, read `references/codex-subagent-completion.md`.

## Code changes

Favor readability and clear names over brevity.
Where permitted, keep readable calls and declarations on one line.
When wrapping, group related arguments, parameters or comparisons.
Add tests only for user, repo or workflow requirements or regressions the suite misses.
