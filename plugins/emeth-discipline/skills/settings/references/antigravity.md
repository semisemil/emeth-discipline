# Antigravity write-access and dashboard recovery

Retry only the failing outside-workspace write or user-facing `dashboard open` command with `BypassSandbox: true` to request user approval.
If approval is unavailable or denied, report the directory or port and error as pending.
