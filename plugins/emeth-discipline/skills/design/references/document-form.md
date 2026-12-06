# Design document form

## Select the content

Include the requested outcome and what the intended reader needs to decide, implement or verify it.
Test each passage against the reader's knowledge and linked sources: if removal changes none of those outcomes, delete it rather than moving it elsewhere.
For workspace rules, cite the source and explain the constraint on this design instead of copying instructions.
Distinguish selected choices from proposals, examples, reported experiments and optional follow-up.
Keep needed selection history, investigation records and reviews in supporting documents.
Collect open decisions and missing facts in one place, with their impact and affected parts; link there from those parts.

## Design structure

Introduce the system or change as a whole before its dependent details.
Group sections and later additions by the reader's task or the part that owns the responsibility, behavior or state.
Explain the boundaries, connections, data, interfaces and transitions the reader needs, not a fixed set of sections.
Connect requirements to selected choices and give their reasons beside the choice or in its rationale section.
Record significant architectural decisions through [decision templates](../../architecture-memory/references/decision-templates.md).
Locate each contract at its owning component or shared interface; reuse contracts already established in task or architecture documents.
Runtime views follow those components and contracts from trigger through state changes to success or recovery.

## Explain the design

Place views beside the relationships they clarify; use arc42 where it fits.
Use C4 for structure: context shows system boundaries and external actors, containers show applications and data stores, components show responsibilities within one container.
Name roles and label directed relationships only to the level supported by sources or accepted decisions.
Distinguish missing evidence from a decision known to be open.
Use sequence or state diagrams for behavior and tables for parallel contracts.
Use Mermaid in Markdown that supports it unless the user specifies another format; a product renderer restriction does not govern the document.
Explain material tradeoffs the view does not show.

For new or changed contracts, specify:

- Operations: inputs, successful outputs and failure conditions.
- Structured data: affected fields, types, meanings and validity conditions.
- Database schemas: keys, constraints and indexes.
- Acceptance scenarios: conditions and expected results.

## Check the complete document

Check the overview, supporting documents and diagrams against requested outcomes and accepted choices.
A reader can follow an important scenario from the overview to its owning parts without reconstructing scattered rules.
Boundaries, diagram levels, responsibilities and transitions agree with the selected conventions and contracts.
Settled parts remain usable without treating open choices as decisions.
