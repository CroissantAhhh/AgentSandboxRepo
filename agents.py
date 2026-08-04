"""
A few simple agent configs to poke at with run.py.

Each entry is a name -> ClaudeAgentOptions. Add your own to try different
system prompts / tool combinations.
"""

from claude_agent_sdk import ClaudeAgentOptions

from github_tool import github_server

AGENTS = {
    # No tools at all — just talks. Good baseline for comparison.
    "writer": ClaudeAgentOptions(
        system_prompt="You are a concise, plainspoken writer. No fluff.",
        allowed_tools=[],
    ),
    # Read-only: can look at files and search the web, can't change anything.
    "researcher": ClaudeAgentOptions(
        system_prompt="You investigate and report findings. You never modify files.",
        allowed_tools=["Read", "Glob", "Grep", "WebSearch"],
    ),
    # Can read, edit, and run commands — auto-approved so it runs unattended.
    "coder": ClaudeAgentOptions(
        system_prompt="You are a careful senior engineer. Make the smallest change that works.",
        allowed_tools=["Read", "Edit", "Write", "Bash", "Glob", "Grep"],
        permission_mode="acceptEdits",
    ),
    # Calls the real GitHub API (including your own account, via GITHUB_TOKEN)
    # through a custom in-process MCP tool (github_tool.py). Locked to only
    # the four github_tool functions — no WebFetch/Bash escape hatch, since
    # this one can act on your real account.
    "github": ClaudeAgentOptions(
        system_prompt=(
            "You help with GitHub: looking up repos, checking the user's own "
            "profile/repos, and creating issues when asked. Confirm the "
            "owner/repo and title before creating an issue."
        ),
        mcp_servers={"github": github_server},
        allowed_tools=[
            "mcp__github__get_repo_info",
            "mcp__github__get_my_profile",
            "mcp__github__list_my_repos",
            "mcp__github__create_issue",
        ],
        disallowed_tools=["WebFetch", "WebSearch", "Bash", "Read", "Write", "Edit"],
    ),
}
