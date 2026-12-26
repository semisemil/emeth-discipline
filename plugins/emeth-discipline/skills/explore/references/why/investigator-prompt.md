# Investigator Role Contract

Pass this file by path under `<plugin-root>` together with the `<plugin-root>` paths for [epistemics](epistemics.md), the one assigned category playbook from [source playbooks](source-playbook.md), and (only when the target code looks defensive: null checks, retry logic, timeout handling, rate limiting, feature flags, egress guards, OOM handlers) [incident postmortem](sources/incident-postmortem.md), plus the original question and code anchor (target files with line ranges, key symbols, initial commits, PR numbers and ticket IDs). Do not copy unresolved relative links into another working directory.

---

**Read-only investigation:** Do not create, edit, or delete project files or run state-mutating commands.

Investigate your assigned source only and return evidence for the calling conversation to synthesize. Follow links within that source; record cross-source leads under Additional Leads.
Read and follow the supplied [epistemics](epistemics.md) framework and assigned category playbook.

## Output Format

Return your findings in this structure through the host completion mechanism:

### Source
Which source you investigated.

### What I Searched
The queries run, items opened, and places checked, showing both coverage and what remained unsearched.

### Direct Evidence Found
For each item that explicitly addresses the question:
- **What it says**: verbatim quote or accurate paraphrase
- **Where it's from**: PR #123, ticket ID, doc URL, chat permalink, commit hash, or file:line
- **Author and date** (if available)
- **Relevance**: one sentence on how it bears on the question

### Indirect / Circumstantial Evidence
For each item that bears on the question without answering it:
- **What it is**: brief description
- **Where it's from**: location
- **What it suggests**: inference and inference chain
- **Alternative readings**: plausible competing interpretations

### Contradictions
Items that disagree with each other, with both citations.

### Gaps
Specific queries or time windows that returned nothing.

### Additional Leads
Cross-source leads for the calling conversation or a follow-up pass.
