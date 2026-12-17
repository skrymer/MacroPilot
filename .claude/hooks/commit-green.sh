#!/usr/bin/env bash
# Commits what is staged only when the named tests pass: the one sanctioned way to run a green and
# commit it in one command. Jest's output goes to a log; its summary, its status and the log's path
# are printed. On #556 about seventeen turns went to the guards' refusals of the hand-built forms
# (a gate and a commit in one command, a piped run, a read through Bash).
#   .claude/hooks/commit-green.sh "<message>" <test path>...
set -uo pipefail

message=${1:?a commit message}
shift
[ $# -gt 0 ] || { echo "commit-green.sh: name the tests that cover the change" >&2; exit 2; }

root=$(git rev-parse --show-toplevel)
log=$(mktemp "${TMPDIR:-/tmp}/commit-green-XXXXXX.log")
(cd "$root" && node_modules/.bin/jest "$@" --runTestsByPath) >"$log" 2>&1
jest=$?
grep -E '^(Tests|Test Suites):|✕' "$log"
echo "jest=$jest (log: $log)"
[ "$jest" -eq 0 ] || exit 1
# jest-expo compiles with babel and never type-checks: on #557 a test's type error rode four commits.
# The same two projects as `npm run typecheck`.
(cd "$root" && node_modules/.bin/tsc --noEmit && node_modules/.bin/tsc --noEmit -p tsconfig.tooling.json)
tsc=$?
echo "tsc=$tsc"
[ "$tsc" -eq 0 ] || exit 1
git commit -q -m "$message" && git log --oneline -1
