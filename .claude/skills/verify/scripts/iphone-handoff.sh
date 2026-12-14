#!/usr/bin/env bash
# Prepares the user's iPhone test of an epic (verify, *When a PRD's last issue has merged*, step 6), and
# prints its Step 0. At epic 7's handoff the phone loaded another project's Metro on 8081, the checkout
# named to serve was 489 commits behind, Metro had been stopped, and a build was asked for on a guess
# (LEDGER, epic 7).
#   iphone-handoff.sh <checkout that serves main>
set -uo pipefail

dir="${1:?the checkout that serves main}"
timeout 10 git -C "$dir" fetch -q origin main 2>/dev/null
behind=$(git -C "$dir" rev-list --count HEAD..origin/main) || exit 1
if [ "$behind" -gt 0 ]; then
  commits=$([ "$behind" -eq 1 ] && echo commit || echo commits)
  echo "$dir is $behind $commits behind origin/main: serve main from a checkout at origin/main (git merge --ff-only origin/main, or a worktree at it)." >&2
  exit 1
fi
