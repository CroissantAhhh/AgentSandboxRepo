"""Read-only local git tools for agents that shouldn't get raw Bash access
(e.g. a reviewer that should only ever be able to look, never touch)."""

import subprocess

from claude_agent_sdk import create_sdk_mcp_server, tool


def _git(*args: str) -> str:
    result = subprocess.run(["git", *args], capture_output=True, text=True)
    return result.stdout if result.returncode == 0 else f"git error: {result.stderr.strip()}"


@tool("get_log", "Show recent commit history for game/.", {"limit": int})
async def get_log(args: dict) -> dict:
    text = _git("log", f"-{args.get('limit') or 10}", "--oneline", "--", "game/")
    return {"content": [{"type": "text", "text": text or "No commits yet."}]}


@tool(
    "get_diff",
    "Show the diff between two git refs, scoped to game/.",
    {"base": str, "head": str},
)
async def get_diff(args: dict) -> dict:
    text = _git("diff", f"{args['base']}...{args['head']}", "--", "game/")
    return {"content": [{"type": "text", "text": text or "No diff."}]}


repo_server = create_sdk_mcp_server(name="repo", version="1.0.0", tools=[get_log, get_diff])
