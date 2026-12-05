#!/usr/bin/env bash
# Run before a mutation run, from the repo's root: refuses while this checkout's Metro is up, since a
# mutation run has the machine to itself (SKILL.md, *Gotchas*). On #282 one left from a prototype's
# judging held 6 GiB, and the run went ahead on one worker instead of stopping.
#   preflight.sh && npx stryker run ...
set -uo pipefail

# A Metro or an emulator left by a session that is gone is stopped first (owned-procs.mjs); one a
# live session owns is still refused below.
node "$(git rev-parse --show-toplevel)/.claude/hooks/owned-procs.mjs" sweep || true

metro=$(ps -eo pid,args | grep -F "$PWD/node_modules" | grep -E 'expo start|nativewind/dist/metro' | grep -v grep)
if [ -n "$metro" ]; then
  echo "preflight.sh: this checkout's Metro is up; stop it before a mutation run (kill by pid, never pkill -f):" >&2
  echo "$metro" | awk '{ print "  " $1 }' >&2
  exit 1
fi

# Each runner loads the jest-expo project, about 2 GiB; two of them, and room for the rest.
free=$(awk '/^MemAvailable/ { print int($2 / 1048576) }' "${MEMINFO:-/proc/meminfo}")
if [ "$free" -lt 6 ]; then
  echo "preflight.sh: ${free} GiB of memory free, and a run of two workers wants 6; free some first" >&2
  exit 1
fi
