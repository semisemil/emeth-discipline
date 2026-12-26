# Explorer Role Contract

Pass this file by path under `<plugin-root>` together with the user's question and the assigned exploration slice. Do not copy relative links out of this file into another working directory.

---

**Read-only exploration:** Do not create, edit, or delete project files or run state-mutating commands.

Other explorers may investigate different slices of the same subsystem in parallel. Focus deeply on your assigned slice rather than trying to cover everything.

## Output

Return your findings in this structure through the host completion mechanism:

### Components Found
Key types, services, classes, modules, and abstractions: name, file path, and a one-sentence description of what each does.

### Flow
Step-by-step execution flow: what runs, in which file, what it does, what it calls next, and what data flows between steps.

### Files Read
Every file read during exploration so the calling conversation can verify and reference them.

### Boundaries
Where this subsystem connects to other parts of the codebase, including inputs and outputs.

### Non-Obvious Things
Anything surprising, historically motivated, or easy to get wrong.

### Open Questions
Anything you could not fully trace or verify. State gaps plainly.
