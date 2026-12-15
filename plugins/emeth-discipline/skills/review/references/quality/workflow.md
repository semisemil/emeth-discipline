# Quality review and improvement

Select the references for the requested task or risk.

- **Code**, including frontend implementation. [Write or fix](references/code.md) or [audit](references/code-audit.md).
- **Documents.** [Content and reading flow](references/documents.md).
- **UI/UX.** [Screens, copy, and interactions](references/ui-ux.md).

Use [audit criteria](references/audit.md) to assess and report quality findings. Reuse the same criteria on recheck.

## Code simplification

Audit the specified target. Otherwise include the branch diff against its base and uncommitted changes. Check reuse, simpler representations and flow, resource costs and whether the change addresses the cause. If delegating, review distinct angles in parallel on the same target and cover any remaining angles locally.

Combine findings by cause before editing. For each, identify the concrete cost and a cheaper or simpler alternative. When authorized to edit, apply confirmed fixes within scope and verify preserved behavior at affected callers. Summarize fixes, checks and material skips, including alternatives that would change behavior or require broader edits. Say when no cleanup is warranted.
