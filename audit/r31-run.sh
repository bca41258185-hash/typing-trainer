#!/bin/bash
# R31 runner: codex visual upgrade, then independent full verification. No commit, no push.
cd /workspace/typing-trainer
export PATH="$(npm prefix -g)/bin:$PATH"
codex exec --dangerously-bypass-approvals-and-sandbox -m gpt-6.3-astra -c model_reasoning_effort="medium" -C /workspace/typing-trainer - < audit/r31-prompt-visual.md > audit/codex-r31-visual.log 2>&1
echo "CODEX_EXIT $?" > /tmp/r31-codex-done.txt
