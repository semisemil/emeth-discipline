# Incident & Postmortem Context

Apply only the cue matching your assigned source category. Do not search outside your assigned source.

- **Source control (Git / PRs)**: look for commits or PRs mentioning incidents, defensive checks, or revert-and-reapply pairs around the target change.
- **Issue / ticket tracker**: look for tickets labeled with incident, severity, postmortem action items, or reliability tags.
- **Long-form documents**: look for postmortems, incident reviews, or runbooks referencing the affected component or error around the change date.
- **Real-time team chat**: search incident or severity channels around the dates the target code was added or changed.
- **Infrastructure observability**: check alert/monitor history, SLO breaches, or incident timelines around the change date.
- **Error / exception tracking**: look for error spikes, regressions, or resolved issues tied to the defensive check's error signature.
- **Product analytics warehouse**: check anomaly drops, error-event spikes, or experiment rollbacks around the change date.
