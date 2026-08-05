"""
Agent config for working on this project directly.

Run with: python run.py coder "<task>"
"""

from claude_agent_sdk import ClaudeAgentOptions

AGENTS = {
    # Reads PROJECT_NOTES.md first so it has the established design
    # context/history instead of starting cold.
    "coder": ClaudeAgentOptions(
        system_prompt=(
            "You work on the zzz-disc-sim project. Before doing anything else, "
            "read PROJECT_NOTES.md in the current directory — it has the "
            "established design language, file layout, and known open issues "
            "from prior work on this project. Follow those conventions rather "
            "than reinventing them. Keep changes scoped to what's asked; don't "
            "redesign parts that weren't mentioned. Run `node --check app.js` "
            "after JS edits."
        ),
        allowed_tools=["Read", "Edit", "Write", "Bash", "Glob", "Grep"],
        permission_mode="acceptEdits",
    ),
}
