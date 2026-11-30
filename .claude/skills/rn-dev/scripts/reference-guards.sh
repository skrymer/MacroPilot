#!/usr/bin/env bash
# Every guard a reference result passes through, so that a port takes each into its first tests
# (rn-dev, *Test strategy*): the `require(`, `check(` and `init {` lines, and the boolean predicates
# (`fun isMeasurable(...)`), printed as <path>:<line>: <text>.
#
#   reference-guards.sh <kt path>...
#
# Each path is the reference's, as `show.sh -l` lists it, and is read through
# ~/Development/macropilot-reference/show.sh at the commit that is running. REF_SHOW names another
# reader (the tests use `cat`). A path that cannot be read fails the run: an empty answer is not
# "no guards". Read each guard and predicate printed, and follow a predicate to what it judges.
set -euo pipefail

[ $# -ge 1 ] || { echo 'usage: reference-guards.sh <kt path>...' >&2; exit 2; }
show="${REF_SHOW:-$HOME/Development/macropilot-reference/show.sh}"

for path in "$@"; do
  text="$("$show" "$path")"
  grep -nE '\b(require|check|requireNotNull|checkNotNull)\s*\(|\binit\s*\{|\bfun is[A-Z][A-Za-z0-9_]*\s*\(' <<<"$text" |
    sed -E "s/^([0-9]+):[[:space:]]*/$(sed 's/[\/&]/\\&/g' <<<"$path"):\1: /" || true
done
