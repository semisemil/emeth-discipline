# Challenge

Spawn two independent reviewers to adversarially review code changes. The adversarial signal comes from independent reviews, not assigned personas. The deliverable is a synthesized verdict. Do NOT auto-apply changes.

## Step 1, Scope

Identify what to review from context:

- If the user points at specific files or a diff, use that.
- If on a feature branch, run `git diff main...HEAD` (or the appropriate base branch) for the full changeset.
- If the user's message references recent work, gather the relevant files.

Package the diff or file contents with any surrounding context files the reviewers need to understand the code.

## Step 2, Grounding

Before spawning reviewers, gather the original request, agreed constraints, relevant contracts and explicit user decisions verbatim or by path, without rewriting them into author rationale or expected conclusions.
If a requirement is disputed or ambiguous, list the competing readings as open questions rather than choosing one for the reviewers; ask the user first only when the ambiguity would block useful review.

## Step 3, Spawn Reviewers

Launch both reviewers in fresh contexts without parent analysis in a single message with the host's subagent tool, labeled Reviewer A and Reviewer B.

Each reviewer is read-only. Use reviewer settings and unsupported-setting handling in [subagents.md — Subagents](subagents.md#subagents), with the host mapping in [subagents.md — Harness](subagents.md#harness).

Read [reviewer prompt](challenge/reviewer-prompt.md) and fill in the same template for every reviewer with the grounding from Step 2 (original request, explicit constraints and any open questions), the diff or file contents, the rubric from [rubric](challenge/rubric.md), and the code-quality lens from [code quality review](challenge/code-quality-review.md).

## Step 4, Synthesize

Merge equivalent findings and name every reviewer who raised each one. Give independent agreement the most weight, assess lone findings and record explicit disagreements.

## Step 5, Lead Judgment

Act as lead reviewer, exercising judgment rather than neutrally aggregating findings. Read [lead judgment](challenge/lead-judgment.md) for the full framework. Put every finding in one of four buckets, with the reviewer(s) that raised it and a one-line rationale.

- **Act on**. Real issues affecting correctness, security, or maintainability given the actual goals. They would block a real PR.
- **Consider**. Legitimate, but you're not sure they outweigh the cost of addressing them now. Worth the user's attention.
- **Noted**. Technically valid but not actionable. Context-dependent, premature optimization, or low-impact at this stage.
- **Dismissed**. Wrong, nitpicky, or missing context, with a brief reason.

## Output Format

### Grounding
> [Original request, explicit constraints and any open questions from Step 2]

### Reviewers
- Reviewer [label]: [model name], [N findings] (one bullet per reviewer)

### Act On
[Each: description, which reviewers raised it, why it matters.]

### Consider
[Each: description, which reviewers raised it, the tradeoff.]

### Noted
[Brief list.]

### Dismissed
[Each with a brief rationale.]

### Agreement Map
[Where reviewers agreed and diverged, and what that pattern tells us.]
