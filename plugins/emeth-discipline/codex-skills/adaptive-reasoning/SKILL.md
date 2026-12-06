---
name: adaptive-reasoning
disable-model-invocation: true
description: Adjust this Codex session's reasoning effort as the work changes.
---

# Adaptive Reasoning

Choose a reasoning effort that matches the remaining work, considering decision difficulty and remaining uncertainty.
Keep the current effort when it fits, raise it when deeper reasoning is needed, and lower it when the remaining work requires less reasoning.

Do not change the model.

When adjusting reasoning effort is useful, call the Codex app's `send_message_to_thread` tool with:

- `threadId`: the current session ID from `CODEX_THREAD_ID`.
- `thinking`: a supported reasoning effort for the current model.
- `prompt`: a short instruction to continue the user's task while maintaining adaptive reasoning.

Omit the `model` argument.
If `send_message_to_thread` confirms that the follow-up turn is scheduled, end the current turn without repeating the user's task.
If the current session ID or tool is unavailable, the call fails, or handoff is not confirmed, continue the user's task with the current setting and tell the user that reasoning effort could not be adjusted.
