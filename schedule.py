"""
Runs writer, researcher, and coder once a minute for ~10 minutes.
Each appends to log.txt in a different way:
  - writer:     no tools, so this script captures its reply and appends it
  - researcher: read-only, same as writer but a different format
  - coder:      has Bash/Edit, so it appends to log.txt itself
"""

import asyncio
from datetime import datetime

from claude_agent_sdk import AssistantMessage, query

from agents import AGENTS

LOG_FILE = "log.txt"
CYCLES = 10
INTERVAL_SECONDS = 60

WRITER_TASK = "In one plain sentence, explain what a hash map is."
RESEARCHER_TASK = "Read README.md in this repo and report one fact about this project, in one sentence."
CODER_TASK = (
    f"Append exactly one line to {LOG_FILE} using a Bash command with `>>` "
    "(never overwrite the file). Format the line as "
    "`# coder @ <current time HH:MM:SS>: <a one-line fact about Python>`. "
    "Do not print anything else."
)


async def ask(agent_name: str, task: str) -> str:
    chunks = []
    async for message in query(prompt=task, options=AGENTS[agent_name]):
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if hasattr(block, "text"):
                    chunks.append(block.text)
    return "\n".join(chunks).strip()


def append(text: str) -> None:
    with open(LOG_FILE, "a") as f:
        f.write(text)


async def run_cycle(cycle: int) -> None:
    timestamp = datetime.now().strftime("%H:%M:%S")

    writer_text = await ask("writer", WRITER_TASK)
    append(f"[WRITER {timestamp}] {writer_text}\n")

    researcher_text = await ask("researcher", RESEARCHER_TASK)
    append(f"> RESEARCHER {timestamp}: {researcher_text}\n")

    await ask("coder", CODER_TASK)  # coder writes its own line via Bash

    append("\n")
    print(f"cycle {cycle}/{CYCLES} done @ {timestamp}")


async def main() -> None:
    open(LOG_FILE, "a").close()
    for cycle in range(1, CYCLES + 1):
        await run_cycle(cycle)
        if cycle < CYCLES:
            await asyncio.sleep(INTERVAL_SECONDS)


if __name__ == "__main__":
    asyncio.run(main())
