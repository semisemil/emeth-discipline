# Why

Investigate the motivation and intent behind code. The companion workflow in [how.md](how.md) answers what the code does and how it works; this workflow answers what forces led to its shape.

## Core epistemic posture

Cite direct evidence with exact locations, hedge inferences with visible reasoning, name searched gaps explicitly, and never infer intent from code alone.
For multi-source or contested rationale, read [epistemics](why/epistemics.md) for the full confidence framework.

## Step 1. Understand the Target and the Question

The **target** is usually a chunk of code, a pattern, a feature, or a named design decision. The **question** is usually a design rationale, a tradeoff, a motivating edge case, an external constraint, dead code, or a broad history sweep.

If the target is vague ("why do we do it this way?" with no clear referent), state your best interpretation briefly from conversation context so the user can redirect, then proceed.

## Step 2. Choose the evidence path

For a bounded local history question, start with the relevant lines and a short commit summary (`git log --follow -n 5 --oneline -- <file>`). Use `git blame -L <start>,<end> -- <file>` to identify a specific change and `git show <commit> -- <path-at-commit>` only when its diff matters. If local evidence answers the question cleanly, report the rationale, citations and limits directly without loading the multi-source synthesis template.

For a question that needs external evidence, carry forward the relevant paths, symbols, commits and unresolved questions. Follow linked PRs or tickets only where they can explain the change. Investigate directly in the calling conversation by default, consulting the matching category playbook in [source playbooks](why/source-playbook.md). Delegate only when unresolved rationale depends on multiple independent external sources whose parallel search or output isolation justifies separate investigators.

## Step 3. Delegate independent evidence questions

Use this step only when Step 2 leaves material rationale gaps requiring multiple independent external sources.
Inherit the parent model and reasoning effort by default unless the user specifies otherwise. Spawn investigators with connected MCP tools available; where read-only mode removes MCP access or is unavailable, spawn a general subagent and rely on the role contract's explicit no-write constraint.

### Discovery

Before spawning investigators, inspect the MCP tools connected to your harness (usually prefixed with the server name, such as `mcp__<server>__<tool>`).

Match each connected MCP to one category below by its primary evidence using its name, instructions, tools and resource descriptors. Note ambiguous matches under `Sources Consulted` / `What We Don't Know`. Use local git for history and `gh` for PRs when available.

Connected MCP servers are candidate sources, not a mandatory spawn list. Select only the one or two categories most likely to resolve the current evidence gap and run those independent inquiries concurrently.

Assign one investigator per selected category, passing `<plugin-root>` paths for the [investigator role contract](why/investigator-prompt.md), [epistemics](why/epistemics.md), the matching category playbook from [source playbooks](why/source-playbook.md) (and [incident postmortem](why/sources/incident-postmortem.md) when the target code looks defensive), plus the original question and code anchor.

### Evidence categories

1. **Source control** (git history, `gh` for PRs, code comments, tests). Available locally without a connected service. Best at *implementation-time rationale captured during review*.
2. **Issue / ticket tracker** (e.g. Linear, Jira, GitHub Issues, Plane, Shortcut MCP). Best at *the product or business forcing function*. Strongest when the why is external to engineering.
3. **Long-form documents** (e.g. Notion, Confluence, Google Docs, Coda MCP). Best at *long-form design rationale*, written out before it becomes code.
4. **Real-time team chat** (e.g. Slack, Discord, Microsoft Teams, Mattermost MCP). Best at *real-time deliberation that never reached a doc*.
5. **Infrastructure observability** (e.g. Datadog, New Relic, Honeycomb, Grafana, Splunk MCP). Best at *infrastructure and runtime reality that motivated the code*.
6. **Error / exception tracking** (e.g. Sentry, Rollbar, Bugsnag, Airbrake MCP). Best at *specific exceptions and error trajectories that motivated defensive or corrective code*.
7. **Product analytics warehouse** (e.g. Databricks, Snowflake, BigQuery, ClickHouse, dbt, Redshift MCP). Best at *product and data reality that shaped the code*.

### When to stop expanding

Stop expanding the search when the evidence answers the question at the stated confidence.
Report searched sources and material coverage limits, including unavailable sources that could change the conclusion.

## Step 4. Synthesize

- **Bounded local answer or `teach.md` support:** return the checked rationale, citations, confidence qualifiers and coverage limits concisely.
- **Multi-source or contested rationale:** apply [epistemics](why/epistemics.md) and the [synthesis contract](why/synthesizer-prompt.md) in the calling conversation, preserving confidence tiers, empty results and reasons for skipped categories.

After Sources Consulted, if the user's rationale question is a precursor to changing the code, convert the lineage findings into a Preserve / Change / Avoid / Risk constraint set for planning the change.

## Common Failure Modes to Avoid

- **Recency bias:** the most recent commit is often accretion over earlier decisions; trace back to the introducing change.
