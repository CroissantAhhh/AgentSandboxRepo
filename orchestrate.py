"""
Multi-agent build loop for game/:

  planner  -> reads ROADMAP.md/notes.md + recent history, adds one planned
              feature (commits straight to main)
  coder    -> implements that feature on a branch, commits
  github   -> opens a pull request for that branch
  reviewer -> reads the real diff, merges it (or leaves a comment and
              doesn't merge)

Each step is a separate, unattended agent from agents.py. Git operations
(branching, committing, pushing) are done by this script, not the agents,
except where an agent's own tool calls are the point (e.g. the github
agent opening the PR, the reviewer merging it).
"""

import asyncio
import re
import subprocess

from dotenv import load_dotenv

load_dotenv()

from claude_agent_sdk import AssistantMessage, query

from agents import AGENTS
from gh_push import push

REPO = "CroissantAhhh/AgentSandboxRepo"
CYCLES = 5
INTERVAL_SECONDS = 20

PLANNER_TASK = (
    "You plan features for an evolving browser clicker game in game/. Read "
    "ROADMAP.md and notes.md, and use mcp__repo__get_log to see recent "
    "commit history, so you know what's already built. Then add exactly "
    "ONE new small, concrete, buildable feature idea as a new unchecked "
    "item (`- [ ] ...`) at the end of ROADMAP.md, and append one or two "
    "sentences to notes.md explaining why you picked it. Do not implement "
    "any code, and don't touch anything in game/."
)


def coder_task_for(feature: str) -> str:
    return (
        f"Implement this planned feature in game/: {feature}\n\n"
        "Keep it additive and small — don't break existing functionality. "
        "When done, check off its item in ROADMAP.md (change its `- [ ]` "
        "to `- [x]`), then stage and commit everything with: git add -A "
        'game/ ROADMAP.md && git commit --author="Coder Agent '
        '<coder@agent-sandbox.local>" -m "<short description>". Do not '
        "push or open a pull request yourself."
    )


def github_task_for(branch: str, feature: str) -> str:
    return (
        f'Open a pull request in {REPO} with head="{branch}", base="main", '
        f'a title summarizing "{feature}", and a short body describing the '
        "change. State the PR number plainly in your reply, e.g. 'PR #7'."
    )


def reviewer_task_for(pr_number: int, branch: str) -> str:
    return (
        f"Review PR #{pr_number} in {REPO} (branch `{branch}` into "
        f"`main`). Use mcp__repo__get_diff with base=main, head={branch} "
        "to see the actual code change — don't just trust the PR "
        "description. If it's safe, additive, and does what it claims, "
        "leave an approving comment via mcp__github__add_comment and then "
        "merge it with mcp__github__merge_pull_request (owner=CroissantAhhh, "
        f"repo=AgentSandboxRepo, number={pr_number}). If something looks "
        "broken, unrelated, or risky, leave a comment explaining the "
        "concern and do NOT merge."
    )


def git(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(["git", *args], capture_output=True, text=True)


def ensure_committed(paths: list[str], author: str, message: str) -> None:
    status = git("status", "--short", "--", *paths).stdout
    if status.strip():
        git("add", "--", *paths)
        git("commit", "--author", author, "-m", message)


def latest_roadmap_item() -> str:
    with open("ROADMAP.md") as f:
        items = [line for line in f if line.strip().startswith("- [ ]")]
    return items[-1].split("- [ ]", 1)[1].strip() if items else "a small polish improvement"


async def ask(agent_name: str, task: str) -> str:
    chunks = []
    async for message in query(prompt=task, options=AGENTS[agent_name]):
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if hasattr(block, "text"):
                    print(block.text)
                    chunks.append(block.text)
    return "\n".join(chunks)


async def run_cycle(cycle: int) -> None:
    git("checkout", "main")
    git("pull", "origin", "main")

    print(f"\n=== cycle {cycle}/{CYCLES}: planner ===")
    await ask("planner", PLANNER_TASK)
    ensure_committed(
        ["ROADMAP.md", "notes.md"],
        "Planner Agent <planner@agent-sandbox.local>",
        f"cycle {cycle}: plan next feature",
    )
    push("main")
    feature = latest_roadmap_item()

    branch = f"agent/cycle-{cycle}"
    git("checkout", "-b", branch)

    print(f"=== cycle {cycle}: coder ===")
    await ask("coder", coder_task_for(feature))
    ensure_committed(
        ["game/", "ROADMAP.md"],
        "Coder Agent <coder@agent-sandbox.local>",
        f"cycle {cycle}: implement {feature}",
    )
    push(branch)

    print(f"=== cycle {cycle}: opening PR ===")
    pr_text = await ask("github", github_task_for(branch, feature))
    match = re.search(r"#(\d+)", pr_text)
    if not match:
        print(f"-- cycle {cycle}/{CYCLES}: no PR number found, skipping review --")
        git("checkout", "main")
        return
    pr_number = int(match.group(1))

    print(f"=== cycle {cycle}: reviewer ===")
    await ask("reviewer", reviewer_task_for(pr_number, branch))

    git("checkout", "main")
    git("pull", "origin", "main")
    print(f"-- cycle {cycle}/{CYCLES} done (PR #{pr_number}, feature: {feature}) --")


async def main() -> None:
    for cycle in range(1, CYCLES + 1):
        await run_cycle(cycle)
        if cycle < CYCLES:
            await asyncio.sleep(INTERVAL_SECONDS)


if __name__ == "__main__":
    asyncio.run(main())
