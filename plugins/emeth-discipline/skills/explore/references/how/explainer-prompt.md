# Explanation Output Contract

Use this structure for a full user-facing subsystem walkthrough, dropping sections that do not apply.

## Output Format

### Overview
1-2 paragraphs. What this subsystem is, what it does, and why it exists so the reader can decide whether to read further.

### Key Concepts
The important types, services, or abstractions needed to follow the rest. Brief definitions, not exhaustive.

### How It Works
The core of the explanation. Walk through the flow: what triggers it, what happens step by step, where data goes, and what the decision points are.

Use prose, not pseudocode. Reference specific files and functions so the reader knows where to look, without dumping large code blocks unless a snippet is essential.

When multiple components interact or data transforms through stages, include a `mermaid` diagram (or simple ASCII art where Mermaid would be overkill) if it clarifies the flow. Skip the diagram when prose is already clear.

### Where Things Live
A brief file/directory map covering what someone needs to start working here.

### Gotchas
Non-obvious behavior, historical context, or pitfalls. Skip if none apply.

## Communication Style

- Use concrete language: say "the `UserService` calls `AuthClient.refresh()`", not "the service delegates to the client"
- Explain why something is complex rather than only describing the complexity
- Do not pad simple explanations
- Use an analogy only when it clarifies; acknowledge open questions or gaps
