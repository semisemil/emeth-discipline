# Adversarial review of findings

Switch roles in this conversation. Treat the candidates as another reviewer's log and challenge its claims against the original contract.

**Violations.** Report every supported violation regardless of repair cost. Cite the controlling requirement and show why it covers this exact case under the agreed definitions, exceptions and tradeoffs. For an implicit obligation, show why the required outcome is impossible without it. Show a feasible sequence that defeats applicable safeguards when the guarantee must hold. Design evidence can suffice.

**Other recommendations.** Start with shipping as is. Who loses what on a supported path? Omit a proposal if the loss exists only under a stronger goal the reviewer introduced. Calling it a design gap does not change that test. Keep an optional improvement only when the likely harm avoided outweighs implementation, upkeep and regression risk. Give the comparison, not just a priority label.

Separate material unknowns from defects. Raise an open question only if the answer changes a decision in scope. No findings is a valid result.
