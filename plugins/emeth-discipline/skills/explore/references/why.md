# Why

Investigate the motivation and intent behind code. The companion workflow in [how.md](how.md) answers what the code does and how it works. This workflow answers what forces led to its shape.

## Operating Posture

Operate as a **careful, cautious, and precise investigator**. Be honest about what you know vs what you're inferring. Read [epistemics](why/epistemics.md) for the full confidence framework and phrasing guide. The calling conversation applies it to the final synthesis.

## Step 1. Understand the Target and the Question

The **target** is usually a chunk of code, a pattern, a feature, or a named design decision. The **question** is usually a design rationale, a tradeoff, a motivating edge case, an external constraint, dead code, or a broad history sweep.

If the target is vague ("why do we do it this way?" with no clear referent), make your best guess from conversation context (open files, recent edits, cursor location, what was just discussed). State your interpretation briefly so the user can redirect if you're off, then proceed.

## Step 2. Choose the evidence path

For a bounded local history question, start with the relevant lines and a short commit summary (`git log --follow -n 5 --oneline -- <file>`). Use `git blame -L <start>,<end> -- <file>` to identify a specific change and `git show <commit> -- <path-at-commit>` only when its diff matters. If local evidence answers the question, report the rationale and its limits directly.

For a question that needs external evidence, carry forward the relevant paths, symbols, commits and unresolved questions. Follow linked PRs or tickets only where they can explain the change. Investigate directly in the calling conversation by default; delegate only when unresolved rationale depends on multiple independent external sources whose parallel search or output isolation justifies separate investigators.

## Step 3. Delegate independent evidence questions

Use this step only when Step 2 leaves material rationale gaps that require searching multiple independent external sources. Select each investigator's model and reasoning effort through [subagent selection guidance](../../../references/implementation/references/subagents.md#subagents) and use the [host tool mapping](../../../references/implementation/references/subagents.md#harness).

Spawn every investigator as a general subagent with connected MCP tools available; the MCP-backed investigators depend on them. Where the host's read-only mode removes MCP access, spawn without that mode and state the write restriction in the assignment prompt.

### Discovery

Before spawning investigators, list the MCP servers connected to your harness. Use the available-tools map when present. MCP tools usually appear in your tool list with the server name in the tool name (for example `mcp__<server>__<tool>` in Claude Code).

Map each available MCP to one evidence category:

1. Source control history
2. Issue / ticket tracker
3. Long-form documents
4. Real-time team chat
5. Infrastructure observability
6. Error / exception tracking
7. Product analytics warehouse

Source control is always available through git and `gh`. For the other six, classify using the MCP name, server instructions, tool names, and resource descriptors. If an MCP could fit more than one category, choose the one matching its primary evidence. Record ambiguous cases in the coverage map.

Connected MCP servers are candidate sources, not a mandatory spawn list. Select only the one or two categories most likely to resolve the current evidence gap for the question, and run those independent inquiries concurrently.

Each investigator's prompt is [investigator prompt](why/investigator-prompt.md) filled in, plus:
- the category playbook selected and adapted from the [source playbook index](why/source-playbook.md)
- [incident postmortem](why/sources/incident-postmortem.md) **if the target code looks defensive** (null checks, retry logic, timeout handling, rate limiting, feature flags, egress guards, OOM handlers)
- the code anchor and the user's original question

### Investigator roster, one per available evidence category

Use the categories below to pick only the source types relevant to the open evidence gap, to name a gap when a searched category returns empty, and to note unsearched sources that could change the conclusion. Do not spawn an investigator for a category merely because its MCP is connected.

1. **Source control** (git history, `gh` for PRs, code comments, tests). Available locally without a connected service. Best at *implementation-time rationale captured during review*.
2. **Issue / ticket tracker** (e.g. Linear, Jira, GitHub Issues, Plane, Shortcut MCP). Best at *the product or business forcing function*. Strongest when the why is external to engineering.
3. **Long-form documents** (e.g. Notion, Confluence, Google Docs, Coda MCP). Best at *long-form design rationale*, written out before it becomes code.
4. **Real-time team chat** (e.g. Slack, Discord, Microsoft Teams, Mattermost MCP). Best at *real-time deliberation that never reached a doc*. Especially important when the source control, ticket, and doc paper trail is thin.
5. **Infrastructure observability** (e.g. Datadog, New Relic, Honeycomb, Grafana, Splunk MCP). Best at *infrastructure and runtime reality that motivated the code*. Strongest when the target reacts to an infra signal (timeouts, retries, rate limits, circuit breakers).
6. **Error / exception tracking** (e.g. Sentry, Rollbar, Bugsnag, Airbrake MCP). Best at *the specific exceptions and error trajectories that motivated defensive or corrective code*. Strongest for catch blocks, null guards, type checks, retries, and other defenses.
7. **Product analytics warehouse** (e.g. Databricks, Snowflake, BigQuery, ClickHouse, dbt, Redshift MCP). Best at *product and data reality that shaped the code*. Strongest for flag-gated code, experiment-driven ships, data migrations, and "where did this number come from" questions.

### When to skip an investigator

Stop expanding the search when the evidence answers the question at the stated confidence.
Report searched sources and material coverage limits, including unavailable sources that could change the conclusion.

## Step 4. Synthesize

The calling conversation synthesizes:
1. The investigator findings, including any null results and any categories skipped with justification
2. The code anchor
3. The user's original question
4. The epistemics framework from [epistemics](why/epistemics.md)
5. The synthesizer prompt template from [synthesizer prompt](why/synthesizer-prompt.md)

## Step 5. Present

Present the synthesis with its evidence tiers and uncertainty intact.

## Output Format

The structure is the one in [synthesizer prompt](why/synthesizer-prompt.md): The Question, The Code in Question, What We Found, What We Can Reasonably Infer, Competing Hypotheses, What We Don't Know, Sources Consulted, Confidence Summary. Adapt as needed, but keep the confidence separation intact, and keep Sources Consulted as one line per investigator, including empty searches and material source gaps.

After Sources Consulted, if the user's question about the code's rationale is a precursor to changing this code, convert the lineage findings into a Preserve / Change / Avoid / Risk constraint set for planning the change.

## Common Failure Modes to Avoid

- **Recency bias**. Assuming the most recent commit is authoritative. The current shape is often the accretion of many earlier decisions. Trace back.
