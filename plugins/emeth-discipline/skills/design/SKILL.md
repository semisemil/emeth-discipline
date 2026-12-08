---
name: design
description: "Explore architecture choices, design or redesign a system, or create, revise and inspect an Emeth Design."
when_to_use: "Architecture decisions, concrete development design, or Emeth Design revision and status."
---

# Design

Reuse the user's requirements, settled choices and relevant evidence.
Resolve gaps that change the design through [design discussion](../rules/references/design-discussion.md); use [clarify-request](../clarify-request/SKILL.md) when the work itself needs a brief and checklist.

- For the design of a concrete development change, use [Design documents](references/documents.md), including requests that ask to design a feature, behavior or interface without naming the document.
- For system architecture exploration and decisions, use [architecture design](references/architecture/workflow.md). Carry its result into the Design document procedure when designing a development change.
- For a Design revision or a document required by the calling workflow, use [Design documents](references/documents.md).
- For a status-only request, use [document status](references/document-status.md): report existing status for read-only status checks, run the status CLI only when a status change is requested, and end there.

Architecture discussion alone does not require a Design document; a concrete development design request does.
Preserve the existing recording conditions: capture agreed durable architecture context through [architecture-memory](../architecture-memory/SKILL.md), and maintain related Designs only within the authorized record scope.

Complete the requested design result with its decisions, rationale and material open choices.
Apply [independent review](../../references/ensemble/workflow.md#independent-review) when delivering a newly selected design or a requested design checkpoint; saving already-settled choices, checking status, or mechanically extending an established shape does not require a new review.
When invoked by another workflow, return the Design path, readiness, open matters and valid review evidence so the caller can continue; otherwise suggest further work only when the result calls for it.
A design request alone does not authorize implementation.
