# Refactor Proof

## Before

Map each requested structural change to its current and intended responsibility owner, call path, dependency direction, or state/data flow; select the relationships needed to judge that change.

Reuse existing goals, plans, and evidence records. When a separate document is useful, use [refactor-proof-plan.md](assets/templates/refactor-proof-plan.md) for a plan or [refactor-proof-report.md](assets/templates/refactor-proof-report.md) for a report; fill applicable sections.

Before changing structure, pin observable behavior, including input handling and error outcomes. Reuse valid checks and cover gaps with a characterization test, snapshot, or equivalence harness.
Verify the structural change against that baseline before applying authorized behavior changes. Report other defects separately.

## Complete

Complete when every requested structural outcome is implemented and evidenced and required checks pass: intended owners, paths, and dependencies are active in the affected code, and coupling targeted for removal or reduction is removed or reduced as planned.

Compare behavior and cost with and without a suspect layer under the conditions it should handle. Prefer removal when contracts and measured needs still hold.
Verify structural outcomes and preserved behavior with relevant checks; link each result to its known coverage. Record unavailable checks as unverified.

When work remains, report the current owner or coupling, intended owner or path, required change, and next proof check.
