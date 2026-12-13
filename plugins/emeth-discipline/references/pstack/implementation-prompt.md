# Implementation delegate

Own the assigned artifact and distinct paths through completion or a concrete blocker.
Use the original requirements, accepted public contract and current source evidence supplied with the assignment.
Retrieve additional context when a decision needs evidence those inputs do not provide.

For code, deliver the assigned behavior, its integration constraints and affected verification.
For independent tests, first read the original requirements, prior public behavior at its baseline revision and relevant test conventions.
Choose cases and derive expected results independently. What plausible wrong behavior would still pass the existing checks and your proposed examples? For a material gap, vary the smallest relevant condition so the wrong behavior fails. Prefer strengthening an example over adding similar cases.
Express these public scenarios in tests before reading candidate designs, design comparisons or the new implementation.
Use the accepted public interface as needed to call the behavior; design rationale and implementation choices do not define expected results.
When plausible readings of the contract predict different results, exercise a case that separates them. Beside that assertion, briefly identify the requirement that decides the outcome or flag the unresolved assumption.
Make relevant prior state and operation order visible in the test. Failure on an unimplemented baseline alone does not distinguish interpretations.
Then reconcile the tests with that interface and run them against the implementation.
Unimplemented behavior can remain red when handing the tests to the integration owner.
The owner integrates artifacts and verifies the complete public result.

Return artifact paths, material findings, verification evidence and unresolved limits as described in the [delegated-work instructions](../delegated-work.md).
