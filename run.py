"""
Usage: python run.py <agent_name> "<task>"
Example: python run.py researcher "What does this repo's README say?"
"""

import asyncio
import sys

from dotenv import load_dotenv

load_dotenv()

from claude_agent_sdk import AssistantMessage, ResultMessage, query

from agents import AGENTS


async def main(agent_name: str, prompt: str):
    options = AGENTS[agent_name]

    async for message in query(prompt=prompt, options=options):
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if hasattr(block, "text"):
                    print(block.text)
                elif hasattr(block, "name"):
                    print(f"  [tool] {block.name}({getattr(block, 'input', '')})")
        elif isinstance(message, ResultMessage):
            print(f"\n-- done: {message.subtype} --")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(f"Usage: python run.py <{'|'.join(AGENTS)}> \"<task>\"")
        sys.exit(1)

    name, task = sys.argv[1], sys.argv[2]
    if name not in AGENTS:
        print(f"Unknown agent '{name}'. Choose from: {', '.join(AGENTS)}")
        sys.exit(1)

    asyncio.run(main(name, task))
