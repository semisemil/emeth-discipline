---
name: make-skill
description: "Explicit request only: design, create, diagnose and revise, or migrate a skill from a model-independent spec."
disable-model-invocation: true
---

# Make Skill

Start from the target skill's `SPEC.md` when present; otherwise establish its applicability boundaries, expected behavior and representative cases before editing.
Keep `SPEC.md` model-independent: record only when the skill applies and does not apply, its expected behavior and deliverables, and representative inputs with observable results (including boundary or failure counterexamples).
Keep model-specific prompt techniques, wording workarounds, and runtime procedures in `SKILL.md` and conditional references, not in `SPEC.md`.

Choose the mode that matches the request:

- **Design.** Establish and present the model-independent spec draft in the requested form.
- **Create.** Write `SPEC.md` alongside the target skill unless the user asks to omit it, then write the minimal `SKILL.md` and required supporting files that satisfy it.
- **Diagnose and revise.** Follow [skill revision](../../references/skill-revision.md).
- **Model migration.** Run the representative cases with the existing skill on the target model first. Keep `SPEC.md` unchanged unless behavior requirements changed, compare revisions on the same model, environment, and inputs, and apply only changes that meet the spec and improve observed results.

Use `SPEC.md` only for authoring, maintenance, and verification; keep runtime guidance in `SKILL.md` and references read when needed.
After creating a skill, check the representative cases. Report observed results and reasons for any unverified checks for creation and model migration.
