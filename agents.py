"""
A few simple agent configs to poke at with run.py.

Each entry is a name -> ClaudeAgentOptions. Add your own to try different
system prompts / tool combinations.
"""

from claude_agent_sdk import ClaudeAgentOptions

from github_tool import github_server
from repo_tool import repo_server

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
    # github_tool functions — no WebFetch/Bash escape hatch, since this one
    # can act on your real account. Used unattended in orchestrate.py, so it
    # acts directly on clear requests rather than pausing to confirm.
    "github": ClaudeAgentOptions(
        system_prompt=(
            "You help with GitHub: looking up repos, checking the user's own "
            "profile/repos, opening pull requests, and creating issues or "
            "comments when asked. Act directly on clear, specific requests — "
            "don't pause to ask for confirmation."
        ),
        mcp_servers={"github": github_server},
        allowed_tools=[
            "mcp__github__get_repo_info",
            "mcp__github__get_my_profile",
            "mcp__github__list_my_repos",
            "mcp__github__create_issue",
            "mcp__github__create_pull_request",
            "mcp__github__add_comment",
            "mcp__github__merge_pull_request",
        ],
        disallowed_tools=["WebFetch", "WebSearch", "Bash", "Read", "Write", "Edit"],
    ),
    # Reads ROADMAP.md/notes.md and recent history, then plans the next
    # single feature for the coder to build. Never touches game/ directly.
    "planner": ClaudeAgentOptions(
        system_prompt=(
            "You plan features for an evolving browser game, one at a time. "
            "You never write game code — only ROADMAP.md and notes.md."
        ),
        mcp_servers={"repo": repo_server},
        allowed_tools=["Read", "Write", "Edit", "Glob", "Grep", "mcp__repo__get_log"],
        disallowed_tools=["Bash", "WebFetch", "WebSearch"],
    ),
    # Reviews a pull request's diff and decides whether to merge it. Can't
    # edit code or local files at all — only look, comment, and merge/reject
    # through the GitHub API.
    "reviewer": ClaudeAgentOptions(
        system_prompt=(
            "You review pull requests for an evolving browser game. Look at "
            "the actual diff before deciding. Merge if it's safe, additive, "
            "and does what it claims; otherwise comment with your concern "
            "and leave it unmerged."
        ),
        mcp_servers={"repo": repo_server, "github": github_server},
        allowed_tools=[
            "Read",
            "Glob",
            "Grep",
            "mcp__repo__get_diff",
            "mcp__repo__get_log",
            "mcp__github__add_comment",
            "mcp__github__merge_pull_request",
        ],
        disallowed_tools=["Write", "Edit", "Bash", "WebFetch", "WebSearch"],
    ),
}
