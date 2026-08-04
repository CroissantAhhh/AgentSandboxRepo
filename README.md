# agent-sandbox

Barebones playground for the [Claude Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview) — define a few agents with different tools/prompts and see how they behave.

## Setup

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

No API key needed if you're logged into Claude Code (`claude login`) — the SDK uses that subscription auth automatically. To use a pay-per-token API key instead, copy `.env.example` to `.env` and fill in `ANTHROPIC_API_KEY` (note: this bills against API credits, separate from a Claude subscription).

## Run

```bash
python run.py writer "Explain what a hash map is in two sentences"
python run.py researcher "What tools do you have access to?"
python run.py coder "Create hello.py that prints Hello, World!"
```

## Scheduled run

```bash
python schedule.py
```

Runs writer, researcher, and coder once a minute for 10 cycles, all appending to `log.txt`. Each agent adds to the file differently: writer and researcher have no write access, so `schedule.py` captures their replies and appends them (in two different formats); coder has Bash/Edit access, so it appends its own line directly.

## Connecting to an external API (GitHub)

`github_tool.py` defines a custom in-process MCP tool set that calls the real GitHub REST API, wired into the `github` agent in `agents.py`. It works two ways:

- **Unauthenticated** — `get_repo_info` works with no setup, e.g. `python run.py github "tell me about torvalds/linux"`.
- **Authenticated (your account)** — `get_my_profile`, `list_my_repos`, and `create_issue` need a `GITHUB_TOKEN`. Create a [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new) scoped to only the repo(s) you want touched, with **Issues: read/write** and **Metadata: read-only** permissions. Put it in `.env` as `GITHUB_TOKEN=...`.

```bash
python run.py github "what's my github profile look like, and what are my 5 most recently updated repos?"
python run.py github "open an issue on <owner>/<repo> titled 'test issue' with body 'testing my agent'"
```

The `github` agent's `disallowed_tools` blocks `WebFetch`/`Bash`/etc, so it can only act through these four vetted functions — it can't route around your scoped token.

## Add your own agent

Edit `agents.py` — add an entry to `AGENTS` with a `system_prompt` and `allowed_tools`.
Available tools: `Read`, `Write`, `Edit`, `Bash`, `Glob`, `Grep`, `WebSearch`, and more (see the [tools reference](https://code.claude.com/docs/en/tools-reference)).
