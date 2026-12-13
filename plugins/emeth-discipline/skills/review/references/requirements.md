# Requirements review

## Anchor the outcomes

Derive required outcomes from the original request and accepted contracts, independently of the proposed solution and tests. For each, identify a final observation that distinguishes fulfillment from a plausible violation.
Where requirements overlap, determine which conditions apply together and to what. If plausible interpretations predict different outcomes, use a case that separates them and justify the expected result from the contract. Flag unresolved ambiguity rather than treating implementation and test agreement as proof.

Read related Memory only when it affects a traced condition. A Memory entry supports a condition only as far as its own recorded evidence does; citing it adds no evidence.

## Trace backward

For each outcome, trace necessary conditions, including omitted ones, backward through inputs, prior state, ordering, and dependencies. Identify what establishes each condition, when, and under which contract or evidence. End at supported initial conditions, external contracts, or explicit evidence boundaries, including unverified environmental assumptions.

Conditions must hold through the final observation across applicable paths, including relevant failures, retries, and reused state. Separate necessary conditions from replaceable mechanisms.

## Check gaps forward

For each suspected gap, trace a concrete input or state allowed by the contract and evidence forward to the final observation. A supported scenario violating a required outcome establishes a defect; insufficient evidence leaves an unresolved condition with a stated way to settle it.

Before implementation, challenge the decision's premises and completeness; future code and test results are not missing evidence.
For integrated results, identify what the actual path assumes for a consequential decision to be valid. Look for an allowed case that breaks that assumption while existing checks still pass. Trace its effect to the public outcome, including paths the tests omit.
Use a focused execution when it settles a material question the available evidence cannot. Distinguish inferred failures from observed ones.

## Return the findings

Report material findings: affected outcome, broken or unsupported condition, sources, established forward scenario, and needed resolution. Keep the full trace internal; state the reviewed scope and unresolved limits.

Finish when every required outcome reaches supported conditions or explicit evidence boundaries and no material investigation or user decision remains actionable.
