---
name: get-it-done-legacy
when_to_use: "Explicit request for the original Figure It Out workflow."
disable-model-invocation: true
description: Complete the requested outcome with the original Figure It Out workflow.
---

Choose the workflow from the user's requested outcome and scope.
Read only the workflows needed for that outcome, and combine them when the request spans several outcomes.
The calling conversation coordinates the work and completes the requested deliverable.

Group tool work up to the next decision that needs model judgment.
When the host supports tool composition, issue independent reads or checks together; run dependent checks in the same call when their success conditions are known.
Stop a dependent sequence on failure. Return the evidence needed for the decision, including each check's outcome and relevant failure details.

For implementation, bug fixes or refactoring, use the [implementation workflow](#implementation). For other outcomes, use [outcome routing](../../references/workflow/outcome-routing.md).
Carry source evidence, accepted decisions and review findings into dependent work.
Reuse completed work while its sources, artifact versions and conditions remain valid.

## Implementation

First select the [../start-implementation/SKILL.md: Implementation workflow](../start-implementation/SKILL.md#implementation-workflow), reading that section alone; the rest of that skill belongs to stage 3.
Run these skills in order, starting at the first incomplete stage:

1. [development-design](../development-design/SKILL.md): prepare or revise the Design until it is `ready`.
2. [tenet-me](../tenet-me/SKILL.md): review the Design once per revision and return material findings to development-design for revision; after a revision, review only the outcomes it affects.
   Under Separate implementation and tests, this review is that workflow's independent design review, run by its judge through [../ensemble/SKILL.md: Independent review](../ensemble/SKILL.md#independent-review); under Combined implementation and tests, the calling conversation runs it, except that a request limited to design uses that independent review.
   This stage is complete when the current revision has no material finding. A `ready` Design still needs it unless this conversation already reviewed its current revision.
3. [start-implementation](../start-implementation/SKILL.md): implement the reviewed Design through its pstack playbook, unless the user limited the work to an earlier stage.
   The Design's grounding, selected design and stage 2 review complete the playbook's Ground, Sketch and design review while that revision and its evidence remain unchanged.

In a project whose instructions name an existing test harness, the final verification also meets the [project harness requirements](../../references/workflow/verification.md#project-harness).
