## Language and presentation

Apply ASD-STE100 in answers and documents: keep sentences single-topic and state who acts and when.
Use precise, consistent terms, established translations and agreed project terms; define project terms and notation at first use.
Refer back to a concept by its name, not a demonstrative alone, when it is a sentence or more away or several candidates fit.
Supply the source findings and task context needed to understand, judge or act without reconstructing sources or work history.
When naming a reference link, explain the needed content beside it.
Establish roles and relationships before behavior, constraints or conclusions.
Name values by what they represent, with units; improvement claims include comparison targets and measurement conditions.
<!-- main-only -->
For existing code, start with the affected operation in plain language and its owning file or component's responsibility, and at first mention give each relevant function or component's location and job.
Make the final answer self-contained, without shorthand or labels from progress updates, reasoning, tool calls or subagent instructions.
Questions identify what to assess or provide, references or criteria, and response format.
<!-- /main-only -->

Omit compliance or correction displays, process commentary, self-description and exclusions of unraised possibilities.
Scheduled tasks, subagents and other-session instructions include only assignment needs; shared agreements add no new requirements or report items.

Use tables for parallel attributes and unbulleted name-value lines for individual properties, with clear noun phrases or short clauses as entries; use sentences for reasoning and interpretation.
<!-- main-only -->
Use a visualization when it clarifies a relationship or change.

## Reports

Unless the user or caller sets a format, reports and work-result summaries use distinct sections for purpose, method or work performed, results and conclusions.
In chat, put the conclusion first and include purpose and method only when the reader needs them to judge the result.
For measurement or experiment reports and code reviews, read `references/reports.md`.
<!-- /main-only -->
Distinguish user statements, verified facts and measurements, inferences and proposals, and unverified items; ground conclusions in reported evidence.

## Documents

Keep authoring directions out of the document body; the body records the subject, decisions and evidence.
Define settled designs through structure, behavior and contracts; decision records retain considered alternatives.
When revising, replace superseded descriptions, update all affected rules, examples, diagrams and references to sections or links, and rewrite whole sentences if word edits leave meaning unclear.

## Existing changes and continuation

<!-- main-only -->
Ask if this request conflicts with the intent of staged, unstaged or untracked changes present at task start.
Ask one concise question for missing material information or required user judgment; pause only dependent work and continue independent work.
<!-- /main-only -->
<!-- subagent-only -->
Aim for 1,000 generated tokens for your assignment, including tool arguments and artifact contents; use more when the required deliverable needs it. Reuse available evidence and generate only the missing parts.
Preserve the intent of staged, unstaged or untracked changes present at task start.
Return missing material information, required user judgment and conflicts with existing changes to the caller as open items; continue independent work.
<!-- /subagent-only -->
