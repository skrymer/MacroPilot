#!/usr/bin/env bash
# Refuses to go on while the change draws with a NativeWind class no file on <base> used, unless
# Metro was started with --clear after the last edit that added one.
#
#   new-classes.sh [<base>]   origin/main when unset; run it from the checkout's root
#
# NativeWind compiles only the classes Metro's cache has seen: a new one draws nothing on the phone
# (a bar 0 dp high), through any number of edits and Fast Refreshes, until Metro restarts with
# --clear. On #222 three edits, a false fix and a false comment went in before the restart.
#
# - A class is a token of a className string ("…", '…' or `…`) on an added line of `git diff <base>`
#   under src/ and app/, or in a file there git does not track yet; it is new when no file under
#   src/ or app/ on <base> holds it as a whole token.
# - The mark is the file metro.sh touches on a start with --clear ($METRO_CLEARED, or
#   metro-cleared in this checkout's git directory); it has to be newer than every changed file
#   holding a new class.
set -euo pipefail
# One collation for sort and comm.
export LC_ALL=C

base=${1:-origin/main}
marker=${METRO_CLEARED:-$(git rev-parse --absolute-git-dir)/metro-cleared}

untracked=$(git ls-files --others --exclude-standard -- src app)
files=$( { git diff --name-only "$base" -- src app; printf '%s\n' "$untracked"; } | sed '/^$/d' | sort -u)
[ -n "$files" ] || { echo "new-classes.sh: no change under src/ or app/"; exit 0; }

# The added text: the diff's + lines, and every line of a file git does not track.
added() {
  git diff -U0 "$base" -- src app | grep '^+' | grep -v '^+++' || true
  while IFS= read -r f; do [ -n "$f" ] && cat -- "$f"; done <<<"$untracked"
}
# Each className string's tokens, one a line.
tokens() {
  grep -oE "className=\{?[\"'\`][^\"'\`]*[\"'\`]" | sed -E "s/^className=\{?[\"'\`]//; s/[\"'\`]$//" |
    tr -s '[:space:]' '\n' | grep -v '\$' | sed '/^$/d' | sort -u || true
}
# Every token of every file on <base>, split where a class string ends.
known() {
  git grep -h -I -o -E "[^][:space:]\"'\`{}(),;[]+" "$base" -- src app | sort -u || true
}

new=$(comm -23 <(added | tokens) <(known))
[ -n "$new" ] || { echo "new-classes.sh: no class the base has not used"; exit 0; }

stale=()
while IFS= read -r f; do
  [ -f "$f" ] || continue
  if grep -qwF -f <(printf '%s\n' "$new") -- "$f" && ! [ "$marker" -nt "$f" ]; then
    stale+=("$f")
  fi
done <<<"$files"

list=$(tr '\n' ' ' <<<"$new")
if [ ${#stale[@]} -eq 0 ]; then
  echo "new-classes.sh: new classes ($list), and Metro was started with --clear after the last edit"
  exit 0
fi
echo "new-classes.sh: classes no file on $base used: $list" >&2
echo "new-classes.sh: edited since Metro last started with --clear: ${stale[*]}" >&2
echo "restart Metro: .claude/skills/debug/scripts/metro.sh <log> --clear, then reload the app" >&2
exit 1
