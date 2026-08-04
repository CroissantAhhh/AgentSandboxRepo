"""Custom MCP tool that lets an agent call the GitHub REST API.

get_repo_info works unauthenticated. get_my_profile, list_my_repos, and
create_issue require a GITHUB_TOKEN env var (a personal access token).
"""

import json
import os
import urllib.error
import urllib.request

from claude_agent_sdk import create_sdk_mcp_server, tool

API_ROOT = "https://api.github.com"


def _request(method: str, path: str, body: dict | None = None) -> dict:
    headers = {"User-Agent": "agent-sandbox", "Accept": "application/vnd.github+json"}
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"

    data = json.dumps(body).encode() if body is not None else None
    request = urllib.request.Request(f"{API_ROOT}{path}", data=data, headers=headers, method=method)
    with urllib.request.urlopen(request, timeout=10) as response:
        return json.loads(response.read())


def _error(e: urllib.error.HTTPError) -> dict:
    return {
        "content": [{"type": "text", "text": f"GitHub API error {e.code}: {e.reason}"}],
        "is_error": True,
    }


@tool(
    "get_repo_info",
    "Look up a public GitHub repo: description, stars, open issues, last push time.",
    {"owner": str, "repo": str},
)
async def get_repo_info(args: dict) -> dict:
    try:
        data = _request("GET", f"/repos/{args['owner']}/{args['repo']}")
    except urllib.error.HTTPError as e:
        return _error(e)

    summary = (
        f"{data['full_name']}: {data.get('description') or 'no description'}\n"
        f"stars: {data['stargazers_count']}, open issues: {data['open_issues_count']}\n"
        f"last push: {data['pushed_at']}"
    )
    return {"content": [{"type": "text", "text": summary}]}


@tool(
    "get_my_profile",
    "Get the authenticated GitHub user's own profile (requires GITHUB_TOKEN).",
    {},
)
async def get_my_profile(args: dict) -> dict:
    try:
        data = _request("GET", "/user")
    except urllib.error.HTTPError as e:
        return _error(e)

    summary = (
        f"{data['login']} ({data.get('name') or 'no name set'})\n"
        f"public repos: {data['public_repos']}, followers: {data['followers']}"
    )
    return {"content": [{"type": "text", "text": summary}]}


@tool(
    "list_my_repos",
    "List the authenticated GitHub user's repos, most recently updated first (requires GITHUB_TOKEN).",
    {},
)
async def list_my_repos(args: dict) -> dict:
    try:
        data = _request("GET", "/user/repos?per_page=15&sort=updated")
    except urllib.error.HTTPError as e:
        return _error(e)

    lines = [
        f"- {repo['full_name']} {'(private)' if repo['private'] else '(public)'} — {repo['stargazers_count']}★"
        for repo in data
    ]
    return {"content": [{"type": "text", "text": "\n".join(lines) or "No repos found."}]}


@tool(
    "create_issue",
    "Create a new issue on a GitHub repo you have write access to (requires GITHUB_TOKEN).",
    {"owner": str, "repo": str, "title": str, "body": str},
)
async def create_issue(args: dict) -> dict:
    try:
        data = _request(
            "POST",
            f"/repos/{args['owner']}/{args['repo']}/issues",
            body={"title": args["title"], "body": args["body"]},
        )
    except urllib.error.HTTPError as e:
        return _error(e)

    return {"content": [{"type": "text", "text": f"Created issue #{data['number']}: {data['html_url']}"}]}


@tool(
    "create_pull_request",
    "Open a pull request from one branch into another (requires GITHUB_TOKEN).",
    {"owner": str, "repo": str, "title": str, "body": str, "head": str, "base": str},
)
async def create_pull_request(args: dict) -> dict:
    try:
        data = _request(
            "POST",
            f"/repos/{args['owner']}/{args['repo']}/pulls",
            body={
                "title": args["title"],
                "body": args["body"],
                "head": args["head"],
                "base": args["base"],
            },
        )
    except urllib.error.HTTPError as e:
        return _error(e)

    return {
        "content": [
            {"type": "text", "text": f"Opened PR #{data['number']}: {data['html_url']}"}
        ]
    }


@tool(
    "add_comment",
    "Add a comment to a GitHub issue or pull request (requires GITHUB_TOKEN).",
    {"owner": str, "repo": str, "number": int, "body": str},
)
async def add_comment(args: dict) -> dict:
    try:
        data = _request(
            "POST",
            f"/repos/{args['owner']}/{args['repo']}/issues/{args['number']}/comments",
            body={"body": args["body"]},
        )
    except urllib.error.HTTPError as e:
        return _error(e)

    return {"content": [{"type": "text", "text": f"Commented: {data['html_url']}"}]}


@tool(
    "merge_pull_request",
    "Merge an open pull request (requires GITHUB_TOKEN with write access).",
    {"owner": str, "repo": str, "number": int},
)
async def merge_pull_request(args: dict) -> dict:
    try:
        data = _request(
            "PUT",
            f"/repos/{args['owner']}/{args['repo']}/pulls/{args['number']}/merge",
        )
    except urllib.error.HTTPError as e:
        return _error(e)

    return {"content": [{"type": "text", "text": f"Merged: {data.get('sha', 'ok')}"}]}


github_server = create_sdk_mcp_server(
    name="github",
    version="1.0.0",
    tools=[
        get_repo_info,
        get_my_profile,
        list_my_repos,
        create_issue,
        create_pull_request,
        add_comment,
        merge_pull_request,
    ],
)
