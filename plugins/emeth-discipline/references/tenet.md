# Tenet: requirements and counterexamples

For each outcome, identify what would distinguish compliance from a plausible violation. Resolve competing readings against the contract, not agreement between code and tests. Flag ambiguity. Vary one condition at a time across allowed cases to isolate its scope.

Trace backward through necessary conditions, including missing ones. What establishes each, when and on what evidence? Consider prior state, ordering, failures, retries and reuse. Treat agreed implementation constraints as requirements. Check the actual implementation even when a substitute produces identical results. Stop at supported facts, external contracts or evidence limits. Consult Memory only for relevant conditions; its claims are only as strong as their recorded evidence.

Check suspected gaps against the contract or actual use. Establish how the conditions can arise together before treating a case as a counterexample. Forcing a state shows its effects, not how the target can reach it. Claim reproduction only for the path and conditions verified.

- **Decisions:** challenge assumptions and completeness where outcomes must hold together. Missing implementation or tests do not refute an idea.
- **Integrated results:** find assumptions the actual path relies on that could fail even with passing tests, including untested paths. Run a focused check when it can settle a material uncertainty.

Keep the trace internal. For each outcome, distinguish support, observed or inferred violations and material unknowns. Give evidence and needed resolution for gaps, with a counterexample for violations. Close only when no material investigation or decision remains.
