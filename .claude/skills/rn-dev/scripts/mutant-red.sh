#!/usr/bin/env bash
# A test's red against a mutant of the code it covers, without editing the source (rn-dev, *Test
# strategy*: a test of a guarantee the code already keeps shows its red first).
#
#   mutant-red.sh <source> <from> <to> <test file> <test name> [--snippet <file>]
#
# A new test is passed as a snippet, kept out of <test file> until its red: the snippet is appended to
# the throwaway copy alone, and a test named here that <test file> holds and HEAD's does not is refused.
# A test already committed (a mutation gap's) is named with no snippet. A red is recorded for
# refactor.mjs close in the git dir.
#
# Copies <source> to tests/zz-mutant-<name>, with <from> replaced by <to> (literal text, found exactly
# once) and its relative imports made absolute, so the copy resolves its modules from inside the repo,
# which a copy in the scratchpad does not (`Cannot find module 'react/compiler-runtime'`). Then runs a
# throwaway copy of <test file> beside it, with the source mapped to the mutant by `jest.mock`, and
# prints the run: the red is that test failing, read for the right reason. The control runs first,
# the same test against the copy left as it is, then the whole file, and a control that fails stops the run. Both copies are removed on
# exit, however it ends. The throwaway test mocks the unit, which ADR 0001 refuses in a committed test:
# it is never committed. Run it from the repo's root.
set -euo pipefail

usage='usage: mutant-red.sh <source> <from> <to> <test file> <test name> [--snippet <file>]'
[ $# -eq 5 ] || { [ $# -eq 7 ] && [ "$6" = --snippet ]; } || { echo "$usage" >&2; exit 2; }
source="$1" from="$2" to="$3" test="$4" name="$5" snippet="${7:-}"
root="$PWD"
base="$(basename "$source")"
mutant="tests/zz-mutant-$base"
scratch="$(dirname "$test")/zzmutant.$(basename "$test" | sed 's/^[^.]*\.//')"

count="$(FROM="$from" node -e 'const s=require("fs").readFileSync(process.argv[1],"utf8");console.log(s.split(process.env.FROM).length-1)' "$source")"
if [ "$count" != 1 ]; then
  echo "mutant-red.sh: <from> found $count times in $source; it has to be found exactly once." >&2
  exit 1
fi

# A new test shows its red before it enters the file (rn-dev, *Test strategy*): one named here that the
# file holds and HEAD's does not went in first, as five did on #363. The pipe's grep reads to the end:
# `grep -q` stops at the first match, git dies of SIGPIPE, and pipefail then reads a test HEAD holds as
# missing (1 run in 5 on #467).
if git rev-parse --verify -q HEAD >/dev/null 2>&1 && grep -qF -- "$name" "$test" &&
  ! git show "HEAD:./$test" 2>/dev/null | grep -F -- "$name" >/dev/null; then
  echo "mutant-red.sh: '$name' is in $test but not in HEAD's: take it out of the file and pass it with --snippet <file>, so its red comes before it goes in." >&2
  exit 1
fi

trap 'rm -f "$root/$mutant" "$root/$mutant.out" "$root/$scratch"' EXIT
# The copy of <source> with $1 in place of <from>.
copy() {
  FROM="$from" TO="$1" DIR="$root/$(dirname "$source")" node -e '
const fs = require("fs");
const s = fs.readFileSync(process.argv[1], "utf8").replace(process.env.FROM, process.env.TO);
fs.writeFileSync(process.argv[2], s.replace(/(from |require\()(["\x27])(\.\.?\/)/g, (_, head, q, rel) => `${head}${q}${process.env.DIR}/${rel}`));
' "$source" "$root/$mutant"
}
{
  echo "jest.mock('$root/${source%.*}', () => jest.requireActual('$root/$mutant'));"
  cat "$test"
  # The new test, appended to the throwaway copy only: it enters the real file after its red.
  [ -z "$snippet" ] || cat "$snippet"
} >"$root/$scratch"
# Jest takes the path as a pattern, and a route group's parentheses are a pattern's.
pattern="$(sed 's/[][()+.*?^$|]/\\&/g' <<<"$scratch")"
# Jest takes -t as a pattern as well, so a name holding a ? or a ( is matched as itself.
named="$(sed 's/[][()+.*?^$|{}\\]/\\&/g' <<<"$name")"
clean() { sed 's/\x1b\[[0-9;]*m//g' | grep -vE '^\s+at |^\s*$' || true; }

# The control: the test against the copy left as it is. A control that fails says the test's figure
# is wrong, and a mutant's red would say nothing.
copy "$from"
echo "== control: $name, against $source as it is"
if ! npx jest -t "$named" -- "$pattern" >"$root/$mutant.out" 2>&1; then
  clean <"$root/$mutant.out"; rm -f "$root/$mutant.out"
  echo "control fails: the test's figure is wrong, work it out from the reference or by hand first" >&2
  exit 1
fi
# A name that matched no test passes with every test skipped, and its mutant's run then says nothing:
# on #391 a %s, and on #392 a ?, read as a control that passed.
if grep -q 'Tests:' "$root/$mutant.out" && ! grep -qE 'Tests:.*[0-9]+ passed' "$root/$mutant.out"; then
  clean <"$root/$mutant.out"; rm -f "$root/$mutant.out"
  echo "no test matched the name '$name' in $test: give a test's name as it is written" >&2
  exit 1
fi
rm -f "$root/$mutant.out"
# The control again, the whole file: a test that passes alone can fail after the file's others, which
# leave state behind (on #220 a seed test leaked into the next), and its mutant's red would say nothing.
if ! npx jest -- "$pattern" >"$root/$mutant.out" 2>&1; then
  clean <"$root/$mutant.out"; rm -f "$root/$mutant.out"
  echo "control fails: the test passes alone but the whole file fails; find what the other tests leave behind" >&2
  exit 1
fi
rm -f "$root/$mutant.out"
# Said in words, so a filter over the output (grep control, tail) cannot take the mutant's failing run
# below for the control's: on #222 a grep for "control" kept the control's heading above the
# mutant's "1 failed", and a real red was filed as a broken control.
echo "control passes"

copy "$to"
echo "== mutant: $name, against $source with: $from -> $to"
red=0
npx jest -t "$named" -- "$pattern" >"$root/$mutant.out" 2>&1 || red=1
clean <"$root/$mutant.out"
# A red counts only where it fails on a line the change adds: the snippet's, or the test file's since
# HEAD. On #486 a mutant failed on the line before a new assertion, so the assertion was never seen
# red. Lines are the test file's, the copy's first line being its jest.mock. A committed test run for
# a mutation gap adds none, and is not asked.
if [ "$red" = 1 ]; then
  lines="$(wc -l <"$test")"
  added="$(
    [ -z "$snippet" ] || seq $((lines + 1)) $((lines + $(wc -l <"$snippet")))
    # Each hunk's added lines, from `+start,count` (a count of 1 left out).
    git diff -U0 HEAD -- "$test" 2>/dev/null | sed -nE 's/^@@ [^+]*\+([0-9]+)(,([0-9]+))? @@.*/\1 \3/p' |
      while read -r start count; do [ "${count:-1}" = 0 ] || seq "$start" $((start + ${count:-1} - 1)); done ||
      true # a checkout with no HEAD yet
  )"
  failed="$(grep -oE "$(basename "$scratch"):[0-9]+:" "$root/$mutant.out" | head -1 | cut -d: -f2 || true)"
  if [ -n "$added" ] && ! grep -qx "$((${failed:-1} - 1))" <<<"$added"; then
    echo "mutant-red.sh: the mutant fails at line $((${failed:-1} - 1)) of $test, which the change did not add: the new assertion was not seen red. Find a mutant that fails on it." >&2
    exit 1
  fi
fi
# A red is recorded where refactor.mjs close reads it: a condition a window put in closes only once a
# test is shown to notice it. Read the run above all the same: a test can fail for the wrong reason.
if [ "$red" = 1 ] && reds="$(git rev-parse --path-format=absolute --git-path refactor-window-reds 2>/dev/null)"; then
  printf '%s\t%s\n' "$source" "$from" >>"$reds"
fi
