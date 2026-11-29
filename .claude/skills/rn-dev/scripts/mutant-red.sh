#!/usr/bin/env bash
# A test's red against a mutant of the code it covers, without editing the source (rn-dev, *Test
# strategy*: a test of a guarantee the code already keeps shows its red first).
#
#   mutant-red.sh <source> <from> <to> <test file> <test name>
#
# Copies <source> to tests/zz-mutant-<name>, with <from> replaced by <to> (literal text, found exactly
# once) and its relative imports made absolute, so the copy resolves its modules from inside the repo,
# which a copy in the scratchpad does not (`Cannot find module 'react/compiler-runtime'`). Then runs a
# throwaway copy of <test file> beside it, with the source mapped to the mutant by `jest.mock`, and
# prints the run: the red is that test failing, read for the right reason. Both copies are removed on
# exit, however it ends. The throwaway test mocks the unit, which ADR 0001 refuses in a committed test:
# it is never committed. Run it from the repo's root, with the new test already in <test file>, or as
# the copy of it the probity refusal asks for.
set -euo pipefail

[ $# -eq 5 ] || { echo 'usage: mutant-red.sh <source> <from> <to> <test file> <test name>' >&2; exit 2; }
source="$1" from="$2" to="$3" test="$4" name="$5"
root="$PWD"
base="$(basename "$source")"
mutant="tests/zz-mutant-$base"
scratch="$(dirname "$test")/zzmutant.$(basename "$test" | sed 's/^[^.]*\.//')"

count="$(FROM="$from" node -e 'const s=require("fs").readFileSync(process.argv[1],"utf8");console.log(s.split(process.env.FROM).length-1)' "$source")"
if [ "$count" != 1 ]; then
  echo "mutant-red.sh: <from> found $count times in $source; it has to be found exactly once." >&2
  exit 1
fi

trap 'rm -f "$root/$mutant" "$root/$scratch"' EXIT
FROM="$from" TO="$to" DIR="$root/$(dirname "$source")" node -e '
const fs = require("fs");
const s = fs.readFileSync(process.argv[1], "utf8").replace(process.env.FROM, process.env.TO);
fs.writeFileSync(process.argv[2], s.replace(/from (["\x27])(\.\.?\/)/g, (_, q, rel) => `from ${q}${process.env.DIR}/${rel}`));
' "$source" "$root/$mutant"
{
  echo "jest.mock('$root/${source%.*}', () => jest.requireActual('$root/$mutant'));"
  cat "$test"
} >"$root/$scratch"

echo "== $name, against $source with: $from -> $to"
# Jest takes the path as a pattern, and a route group's parentheses are a pattern's.
npx jest -t "$name" -- "$(sed 's/[][()+.*?^$|]/\\&/g' <<<"$scratch")" 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -vE '^\s+at |^\s*$' || true
