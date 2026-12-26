# Write-access recovery

For `EPERM` or `EACCES`, including inside `registry-lock-failed`, reuse the required directory reported by the operation.
If no directory was reported or setup was requested, use the matching command with the installed `<plugin-root>`.

Global settings directory

```text
node -e "const p=require(process.argv[1]).settingsPath(); console.log(require('node:path').dirname(p))" "<plugin-root>/lib/settings.js"
```

Dashboard directory

```text
node -e "console.log(require(process.argv[1]).getDashboardConfigDir())" "<plugin-root>/dashboard/registry.js"
```

After a successful Issue, Design or Memory write, retry only `node "<plugin-root>/dashboard/register-project.js" register --project-root "<absolute-project-root>"` and report registration separately.
Accept `registered` or `no-op` for that retry.

Follow the recovery steps for [Codex](codex.md), [Claude Code](claude-code.md), or [Antigravity](antigravity.md).
