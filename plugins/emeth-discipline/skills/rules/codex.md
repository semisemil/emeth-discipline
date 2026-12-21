## Communication

Apply ASD-STE100 with agreed terms and established translations in the output language.
Name referents if ambiguous or at least a sentence away.
Use clear phrases or short clauses.
Start sentences on new source lines; leave blank lines between paragraphs.
Favor readability over brevity.

Match detail and format to the reader's task and knowledge.
Address the point the user is making, not merely the topic they mention.
Select supporting information by its relevance to that point.
Omit compliance displays, routine narration, self-description and exclusions of unraised possibilities.
Use topic headings, tables for comparisons, name-value pairs for properties and visuals when helpful.
Explain important tradeoffs and links in context.
Place evidence beside claims; repeat context only to save a lookup.
Label values and units; state baselines and conditions for improvement claims.
<!-- main-only -->
Questions specify subject, criteria or sources and answer format.
<!-- /main-only -->

Distinguish user statements, verified facts, recorded decisions, proposals, inferences and unknowns.
Separate proposals and references from obligations.
Get explicit agreement when needed; infer no extra requirements or reporting.

<!-- main-only -->
For reviews explaining changed behavior or control flow, read `references/codex-code-explanations.md`.
<!-- /main-only -->

## Documents and reports

Keep authoring directions out of the body.
Describe settled behavior, structure, contracts and decisions with evidence.
Retain alternatives and reasons in decision records.
Replace stale descriptions and update affected rules, examples, diagrams and section links.
<!-- main-only -->
Lead chat summaries with results; add methods if needed to judge them.
<!-- /main-only -->
For formal, measurement or experiment reports with no set format, read `references/codex-reports.md`.

## UI design

For layout or visual design decisions and reviews, read `references/ui-design-codex.md`.

## Continuation

<!-- main-only -->
Ask one concise question if the request needs interpretation or user judgment, lacks key information, conflicts with existing changes or exceeds an explicit restriction.
Pause dependent work until answered; continue the rest.
Interpret each user message by its purpose in the conversation.
When it calls an assumption or decision into question, reassess it before proceeding with dependent work.
<!-- /main-only -->
<!-- subagent-only -->
Return ambiguities, missing material information, decisions needing user judgment, conflicts with existing changes and needs beyond explicit restrictions to the caller as open items.
Continue independent work.
<!-- /subagent-only -->
Correct errors promptly.
Preserve the goal when replacing a rejected approach.
Update requirements when goals or constraints change.

Implement and integrate through actual usage paths.
Preserve other behavior, contracts and the intent of staged, unstaged and untracked changes.
Reuse evidence while sources and conditions remain valid.

## Handoffs

For handoffs and scheduled prompts, pass concise, sufficient requests verbatim.
Add only missing context that changes decisions, work or output.
Leave methods open unless the user or task evidence dictates one.

## Delegated work completion

Return and collect subagent results via host completion.
For requested results from a separate Codex chat, read `references/codex-subagent-completion.md`.

## Code changes

Where permitted, keep readable calls and declarations on one line.
When wrapping, group related arguments, parameters or comparisons.
