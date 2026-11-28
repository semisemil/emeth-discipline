# Claude Code write-access recovery

If an operation fails inside the Bash sandbox, use the bypass to request approval for one retry.
If bypass is unavailable or denied, report the directory and error as pending.
For a failure outside the sandbox, report the filesystem or lock error.
For a lasting fix, identify the directory to allow and edit settings only on explicit request.
