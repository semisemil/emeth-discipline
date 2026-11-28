---
name: make-skill
description: "Design, create, or revise a skill from a spec."
disable-model-invocation: true
---

Start from the target skill's `SPEC.md` when present. Before writing instructions, establish when the skill applies, its expected behavior and deliverables, and representative inputs with observable results.

- **Design.** Provide the spec draft in the requested form.
- **Create.** Save the spec as `SPEC.md` if needed, then write `SKILL.md` and any required supporting files alongside it.
- **Revise.** Edit the affected instructions. Update the spec for requested behavior changes. Save reusable criteria in `SPEC.md` alongside `SKILL.md`.
- **New model.** Run the representative cases with the existing skill on the requested model first. Compare any revision on the same model, environment, and inputs. Apply it when it meets the spec and improves the observed results.

Use `SPEC.md` for authoring and maintenance. Keep runtime guidance in `SKILL.md` and references read when needed.

After creating or revising a skill, check the representative cases. Report observed results and the reasons for any unverified checks.
