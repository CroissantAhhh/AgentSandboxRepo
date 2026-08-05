# agent-sandbox

A playground for the [Claude Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview) that grew into a live demo: a small team of agents — planner, coder, GitHub, reviewer — autonomously plans, builds, opens PRs for, and reviews/merges features on a real browser game in [`game/`](game/), with the whole history visible in `git log` and on GitHub.

## Setup

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

No API key needed if you're logged into Claude Code (`claude login`) — the SDK uses that subscription auth automatically. To use a pay-per-token API key instead, copy `.env.example` to `.env` and fill in `ANTHROPIC_API_KEY`.

## The main demo: agents building a game

```bash
python orchestrate.py
```

Each cycle runs four separate agents (defined in `agents.py`), each with only the tools its job needs:

1. **`planner`** — reads `ROADMAP.md`, `notes.md`, and recent git history, and adds one new feature idea with its reasoning. Can't touch `game/`.
2. **`coder`** — implements that one feature on a fresh branch (`agent/cycle-N`) and commits. Can't touch GitHub.
3. **`github`** — opens a pull request for that branch, through a custom GitHub API tool (`github_tool.py`).
4. **`reviewer`** — reads the actual diff (`repo_tool.py`), and either merges the PR with an approving comment or leaves feedback and blocks the merge. Can't edit code.

`orchestrate.py` handles the git plumbing (branching, committing planner/coder output, pushing); the agents make the decisions and drive their own GitHub actions.

**See the result two ways:**
- Play it — open `game/index.html` in a browser.
- See how it got built — `git log --oneline`, or the [PR history on GitHub](https://github.com/CroissantAhhh/AgentSandboxRepo/pulls?q=is%3Apr), with author, reasoning, and review comments for every feature.

## Simpler pieces

These are smaller/earlier building blocks, useful on their own:

```bash
python run.py writer "Explain what a hash map is in two sentences"
python run.py researcher "What tools do you have access to?"
python run.py coder "Create hello.py that prints Hello, World!"
python run.py github "what's my github profile look like, and what are my 5 most recently updated repos?"
```

- **`schedule.py`** — runs `writer`, `researcher`, and `coder` once a minute for 10 cycles, each appending to `log.txt` in a different way (a minimal example of scheduled/recurring agents).
- **`build_game.py`** — a single-agent version of the game builder: just `coder`, picking and building its own features each cycle, no planning/review/PR loop.

## Connecting to an external API (GitHub)

`github_tool.py` wraps the real GitHub REST API as a custom in-process MCP tool set. `get_repo_info` works unauthenticated; `get_my_profile`, `list_my_repos`, `create_issue`, `create_pull_request`, `add_comment`, and `merge_pull_request` need a `GITHUB_TOKEN` — a [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new) scoped to the repo(s) you want touched, with **Contents**, **Issues**, and **Pull requests** set to read/write, and **Metadata** read-only. Put it in `.env` as `GITHUB_TOKEN=...`.

The `github` agent's `disallowed_tools` blocks `WebFetch`/`Bash`/etc., so it can only act through these vetted functions — it can't route around the scoped token.

`repo_tool.py` is the local counterpart: read-only `git log`/`git diff` as MCP tools, for agents (like `reviewer`) that should be able to look at the repo's history without getting raw `Bash`/`Edit` access.

## Add your own agent

Edit `agents.py` — add an entry to `AGENTS` with a `system_prompt` and `allowed_tools` (and `mcp_servers` if it needs `github_tool` or `repo_tool`).
Available tools: `Read`, `Write`, `Edit`, `Bash`, `Glob`, `Grep`, `WebSearch`, and more (see the [tools reference](https://code.claude.com/docs/en/tools-reference)).
