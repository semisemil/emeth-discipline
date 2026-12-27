# Codex model selection

For automatic delegation, default to `gpt-6.3-astra`. Use it when the delegate must choose a solution, adapt to failures or judge whether the result is sufficient.
The only alternative is `gpt-6.1-terra`, usually at low or medium effort. Choose it for a known procedure the model can reliably execute when correctness and completeness are cheap to check and the savings justify likely retries.

Match reasoning effort to the judgment required, including mistakes verification could miss. Prefer Astra over raising Terra's effort for independent problem solving.

Set both explicitly when supported. Use an inheriting fork only if its settings fit the choice. If neither model is available, report the limitation rather than substituting another.
Record the reason for the choice in one sentence.
Before increasing effort, distinguish missing evidence from reasoning difficulty.

Keep context within 256K or the smaller actual supported limit, without context-extension settings.
Use focused source context rather than copying the full conversation.
