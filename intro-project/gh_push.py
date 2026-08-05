"""Push to GitHub using GITHUB_TOKEN, without the token touching argv or stdout."""

import os
import stat
import subprocess
import tempfile

ASKPASS_SCRIPT = (
    '#!/bin/sh\ncase "$1" in\n'
    '  Username*) echo "x-access-token" ;;\n'
    '  Password*) echo "$GITHUB_TOKEN" ;;\n'
    "esac\n"
)


def push(branch: str) -> str:
    token = os.environ.get("GITHUB_TOKEN")
    if not token:
        return "skipped (no GITHUB_TOKEN)"

    with tempfile.NamedTemporaryFile("w", suffix=".sh", delete=False) as f:
        f.write(ASKPASS_SCRIPT)
        askpass_path = f.name
    os.chmod(askpass_path, stat.S_IRWXU)

    try:
        env = {**os.environ, "GIT_ASKPASS": askpass_path, "GITHUB_TOKEN": token}
        result = subprocess.run(
            ["git", "push", "-u", "origin", branch], env=env, capture_output=True, text=True
        )
        return "pushed" if result.returncode == 0 else f"push failed: {result.stderr.strip()}"
    finally:
        os.remove(askpass_path)
