#!/usr/bin/env bash
# The SessionStart hook: what it prints is added to the session's context. Every hook runs from
# $CLAUDE_PROJECT_DIR, the main checkout, whatever worktree the work is in; through epic 7 that
# checkout stood 489 commits behind, so no hook merged during the epic ever ran (LEDGER, epic 7).
# It warns, and never blocks a session: a failed fetch leaves origin/main as it was last fetched.
set -uo pipefail
dir="${CLAUDE_PROJECT_DIR:-.}"
timeout 10 git -C "$dir" fetch -q origin main 2>/dev/null
behind=$(git -C "$dir" rev-list --count HEAD..origin/main 2>/dev/null) || exit 0
if [ "$behind" -gt 0 ]; then
  commits=$([ "$behind" -eq 1 ] && echo commit || echo commits)
  echo "The main checkout ($dir) is $behind $commits behind origin/main, and every hook runs from it: hooks merged since do not run. Bring it up to date before other work: git stash, git merge --ff-only origin/main, git stash pop."
fi
exit 0
