#!/usr/bin/env python3
"""Start next dev in a new session so a finished shell does not kill it."""

import os
import sys

worktree, database_url, auth_secret, port, log_file, pid_file = sys.argv[1:7]

if os.fork() > 0:
    os.wait()
    sys.exit(0)
os.setsid()
if os.fork() > 0:
    sys.exit(0)

os.chdir(worktree)
os.environ["DATABASE_URL"] = database_url
os.environ["AUTH_SECRET"] = auth_secret
os.environ["AUTH_TRUST_HOST"] = "true"
os.environ["PORT"] = port
os.environ.pop("NODE_ENV", None)

log = open(log_file, "ab", buffering=0)
os.dup2(log.fileno(), 1)
os.dup2(log.fileno(), 2)
devnull = open("/dev/null", "rb")
os.dup2(devnull.fileno(), 0)

os.execvp(
    "pnpm",
    ["pnpm", "exec", "next", "dev", "--port", port, "--hostname", "127.0.0.1"],
)
