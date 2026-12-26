---
name: make-skill
description: "Design, create, diagnose, revise or migrate a reusable skill from a model-independent spec. Not for using an existing skill."
when_to_use: "Designing, creating, diagnosing, revising or migrating a reusable skill, not running an existing skill."
---

# Make Skill

Start from the target skill's `SPEC.md` when present; otherwise establish its applicability boundaries, expected behavior and representative cases before editing.
Keep `SPEC.md` model-independent: record only when the skill applies and does not apply, its expected behavior and deliverables, and representative inputs with observable results (including boundary or failure counterexamples).
Use `SPEC.md` only for authoring, maintenance and verification. Put model-specific techniques, wording workarounds and runtime procedures in `SKILL.md` and conditional references, not in `SPEC.md`.

Choose the mode that matches the request:

- **Design.** Establish and present the model-independent spec draft in the requested form.
- **Create.** Write `SPEC.md` alongside the target skill unless the user asks to omit it, then write the minimal `SKILL.md` and required supporting files that satisfy it.
- **Diagnose and revise.** Follow [skill revision](../../references/skill-revision.md).
- **Model migration.** Run the representative cases with the existing skill on the target model first. Keep `SPEC.md` unchanged unless behavior requirements changed, compare revisions on the same model, environment, and inputs, and apply only changes that meet the spec and improve observed results.

After creating a skill, check the representative cases. Report observed results and reasons for any unverified checks for creation and model migration.
