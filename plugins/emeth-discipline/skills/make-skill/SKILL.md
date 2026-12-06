---
name: make-skill
description: "Design, create, diagnose and revise, or migrate a skill from a model-independent spec."
disable-model-invocation: true
---

# Make Skill

Start from the target skill's `SPEC.md` when present.
Keep `SPEC.md` model-independent: record only when the skill applies and does not apply, its expected behavior and deliverables, and representative inputs with observable results (including boundary or failure counterexamples).
Keep model-specific prompt techniques, wording workarounds, and runtime procedures in `SKILL.md` and conditional references, not in `SPEC.md`.

Choose the mode that matches the request:

- **Design.** Establish and present the model-independent spec draft in the requested form.
- **Create.** Write `SPEC.md` alongside the target skill unless the user asks to omit it, then write the minimal `SKILL.md` and required supporting files that satisfy it.
- **Diagnose and revise.** For a requested behavior change, update both `SPEC.md` and the affected runtime instructions. For a defect or inefficiency, isolate or reproduce the observed failure and its cause first, apply a minimal fix rather than stacking ad-hoc prohibitions, and check both the failing case and unaffected representative cases for regressions. Save reusable criteria in `SPEC.md` alongside `SKILL.md`.
- **Model migration.** Run the representative cases with the existing skill on the target model first. Keep `SPEC.md` unchanged unless behavior requirements changed, compare revisions on the same model, environment, and inputs, and apply only changes that meet the spec and improve observed results.

Use `SPEC.md` only for authoring, maintenance, and verification; keep runtime guidance in `SKILL.md` and references read when needed.
After creating or revising a skill, check the representative cases and report observed results along with the reasons for any unverified checks.
