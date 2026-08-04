"""
Runs the coder agent repeatedly to grow game/ one feature at a time.
Each cycle the agent inspects its own past work (via git log) and adds
exactly one small addition, then commits it. If it forgets to commit,
this script commits whatever changed so the history stays reliable.
"""

import asyncio
import os
import stat
import subprocess
import tempfile

from dotenv import load_dotenv

load_dotenv()

from claude_agent_sdk import AssistantMessage, query

from agents import AGENTS

CYCLES = 8
INTERVAL_SECONDS = 30

TASK = (
    "You're incrementally building a simple browser clicker/idle game in the "
    "game/ directory (index.html, style.css, game.js — plain HTML/CSS/JS, no "
    "build step, no external dependencies).\n\n"
    "First, look at the current state: read the files in game/, and run "
    "`git log --oneline -- game/` to see what's already been added, so you "
    "don't repeat past work.\n\n"
    "Then add exactly ONE new small feature or improvement that makes the "
    "game more fun, playable, or polished (e.g. a click counter, an upgrade "
    "path, a visual effect, a sound, a save/load, a theme, an achievement). "
    "Keep it additive — don't break what's already there, and don't do a "
    "big rewrite.\n\n"
    'When done, stage and commit your change with: git add -A game/ && '
    'git commit --author="Coder Agent <coder@agent-sandbox.local>" -m '
    '"<short description of what you added>". Only touch files inside '
    "game/. Do not push anywhere."
)


def ensure_committed(cycle: int) -> None:
    status = subprocess.run(
        ["git", "status", "--short", "--", "game/"], capture_output=True, text=True
    ).stdout
    if status.strip():
        subprocess.run(["git", "add", "-A", "game/"])
        subprocess.run(
            [
                "git",
                "commit",
                "--author",
                "Coder Agent <coder@agent-sandbox.local>",
                "-m",
                f"cycle {cycle}: auto-committed (agent didn't commit itself)",
            ]
        )


def push() -> str:
    token = os.environ.get("GITHUB_TOKEN")
    if not token:
        return "skipped (no GITHUB_TOKEN)"

    with tempfile.NamedTemporaryFile("w", suffix=".sh", delete=False) as f:
        f.write('#!/bin/sh\ncase "$1" in\n  Username*) echo "x-access-token" ;;\n  Password*) echo "$GITHUB_TOKEN" ;;\nesac\n')
        askpass_path = f.name
    os.chmod(askpass_path, stat.S_IRWXU)

    try:
        env = {**os.environ, "GIT_ASKPASS": askpass_path, "GITHUB_TOKEN": token}
        result = subprocess.run(["git", "push", "origin", "main"], env=env, capture_output=True, text=True)
        return "pushed" if result.returncode == 0 else f"push failed: {result.stderr.strip()}"
    finally:
        os.remove(askpass_path)


async def run_cycle(cycle: int) -> None:
    async for message in query(prompt=TASK, options=AGENTS["coder"]):
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if hasattr(block, "text"):
                    print(block.text)

    ensure_committed(cycle)
    latest = subprocess.run(
        ["git", "log", "-1", "--oneline", "--", "game/"], capture_output=True, text=True
    ).stdout.strip()
    push_status = push()
    print(f"-- cycle {cycle}/{CYCLES} done -> {latest} ({push_status}) --\n")


async def main() -> None:
    for cycle in range(1, CYCLES + 1):
        await run_cycle(cycle)
        if cycle < CYCLES:
            await asyncio.sleep(INTERVAL_SECONDS)


if __name__ == "__main__":
    asyncio.run(main())
