#!/usr/bin/env bash
# PreToolUse and PostToolUse on Bash (`pre` / `post`): production code is written with Edit or
# Write, where probity judges it, never through Bash, where nothing does. Probity matches
# Write|Edit|NotebookEdit only, and a `python3 - <<'EOF' … open(p, 'w')` that rewrites src/ is seen by no gate.
#
# It compares files rather than parsing the command. A matcher has to anticipate `>`, `tee`,
# `sed -i`, `cp`, `mv`, `perl -pi`, and still loses to a heredoc'd interpreter. So `pre` hashes
# every guarded file, writing each blob to git's object store, and `post` hashes again. A guarded
# file that changed is put back from its blob, one the command created is removed, and Claude is
# told which, with exit 2.
#
# - The guarded set is probity's own: the `files` globs of probity.config.ts, so the two cannot
#   drift. The config is read as text, not evaluated, to keep Node off every Bash call; a test
#   pins the read to what the config exports.
# - The checkout the command runs in is snapshotted, plus any other worktree the command names by
#   path or directory, each against its own config, so a command that cd's or names a path into
#   another checkout is covered (follow the checkout, not the session). The session's checkout is
#   not, unless the command runs in it or names it: a worktree agent's `npm ci` rolled back the
#   main session's edits there (#242). A worktree's path inside another checkout does not name
#   that checkout. Unnamed worktrees are left out because other sessions edit them concurrently. A
#   path built in a variable gets past this; the guard catches slipped discipline, not an adversary.
# - A checkout left bare, or where git fails, after the command is not judged: every file would
#   read as changed, and the rollback would revert the session's work besides. `post` stops with
#   exit 2 and says so, rolling nothing back (#242, after a test's `git init` set core.bare).
# - Written and put back within the command (a mutant copied in, the suite run, the original copied
#   back) is refused though nothing is left to roll back: content alone cannot tell it from a file
#   left alone, so `post` also asks which guarded files are newer than the snapshot. Not when HEAD
#   moved in the command: a switch then a pull writes files and can end where it began.
# - Allowed through: a file left as HEAD has it (`git checkout`/`git restore` is a revert, and
#   `git pull`/`switch` move HEAD with the files); a lone `prettier --write` or `eslint --fix`,
#   which reformat but add no behaviour, and only when nothing is chained onto them; and, while a
#   merge, rebase, cherry-pick or revert is stopped on a conflict, an unmerged file or one left as
#   the merge staged it, which a rollback would silently resolve to one side; and what a red
#   `refactor.mjs close` restored to the window's start, which it records in the git dir as
#   `refactor-window-restored` and the next `post` in that checkout consumes.
# - Deleting source under src/ or app/ is let through when the command does nothing else that is rolled
#   back, since Edit and Write cannot delete: write the new file first, then delete the old. A test, a
#   lint rule or the lint config is put back, and Claude is told to ask the user.
# - Not allowed: anything else, `git stash apply` and `pop` included. Set work aside with a WIP
#   commit. A rolled-back write is unstaged too, and its content is kept as a blob the message
#   names, so a rollback never loses work.
# - The pair is keyed by `tool_use_id`. A `post` with no snapshot (the hook added mid-session, a
#   crash) rolls nothing back, nor does a checkout whose config the command removed.
# - Known gaps, accepted because the guard catches slipped discipline, not an adversary:
#   - A `run_in_background` command returns before it writes, so `post` sees nothing. Background
#     use here is Metro and long test runs, which write no guarded file.
#   - A write committed by the same command (`… && git commit -am x`) matches HEAD and passes.
#     Telling it from a rebase or merge, which also leave new content at a new HEAD, is not worth
#     the misfires.
#   - An Edit that lands in a snapshotted checkout while the command runs, as one made in parallel
#     with it would, is rolled back as if Bash wrote it. Its content is kept, as above.
set -uo pipefail
shopt -s nullglob

globs() {
  sed -n '/files: \[/,/\]/p' "$1/probity.config.ts" | grep -o "'[^']*'" | tr -d "'"
}

# A glob as git pathspecs: `{a,b}` expanded, `!x` turned into an exclusion.
expand() {
  local glob="$1"
  if [[ "$glob" =~ ^(.*)\{([^}]*)\}(.*)$ ]]; then
    local head="${BASH_REMATCH[1]}" tail="${BASH_REMATCH[3]}" alt
    IFS=, read -ra alts <<<"${BASH_REMATCH[2]}"
    for alt in "${alts[@]}"; do expand "$head$alt$tail"; done
  elif [[ "$glob" == '!'* ]]; then
    echo ":(exclude)${glob#!}"
  else
    echo ":(glob)$glob"
  fi
}

# `path<TAB>blob` for every guarded file in the checkout. Extra arguments go to hash-object: `pre`
# passes -w, so the post hook can put each blob back.
hashes() {
  local root="$1" paths glob
  shift
  mapfile -t specs < <(globs "$root" | while read -r glob; do expand "$glob"; done)
  # No globs would make the pathspec empty, and ls-files would list every file.
  [ "${#specs[@]}" -gt 0 ] || return 1
  paths="$(git -C "$root" -c core.quotePath=false ls-files --cached --others --exclude-standard -- "${specs[@]}" |
    while read -r p; do [ -f "$root/$p" ] && echo "$p"; done)"
  [ -n "$paths" ] || return 0
  paste <(echo "$paths") <(cd "$root" && git hash-object "$@" --stdin-paths <<<"$paths")
}

roots() {
  local own="" dir="${cwd:-$PWD}" root name named other
  local -a trees
  own="$(git -C "$dir" rev-parse --show-toplevel 2>/dev/null)"
  mapfile -t trees < <(git -C "$dir" worktree list --porcelain 2>/dev/null |
    awk '/^worktree / { p = substr($0, 10) } /^bare$/ { p = "" } /^$/ && p { print p; p = "" }' | sort -u)
  for root in "${trees[@]}"; do
    [ -f "$root/probity.config.ts" ] || continue
    name="${root##*/}"
    # A worktree inside this one names this one's directory in its own path: that is not this one.
    named="$command"
    for other in "${trees[@]}"; do
      [[ "$other" == "$root/"* ]] && named="${named//"$other"/}"
    done
    [[ "$root" == "$own" || "$named" =~ (^|[^[:alnum:]_.-])"$name"($|[^[:alnum:]_.-]) ]] &&
      echo "$root"
  done
}

# Names every guarded file in a snapshot's checkout that holds what it held before the command but
# was written since: a mutant copied in, a suite run, the original copied back. Content alone, as
# the rollback compares it, cannot tell that from a file left alone.
touched() {
  local file="$1" root p blob moved
  root="$(head -1 "$file")"
  # A branch move writes the files it changes, and a switch then a pull can end where it began:
  # HEAD's reflog grown since `pre` counted it is a move, not a write.
  moved="$(git -C "$root" reflog HEAD 2>/dev/null | wc -l)"
  [ "$moved" != "$(cat "${file%/*}/.${file##*/}.reflog" 2>/dev/null)" ] && return
  while IFS=$'\t' read -r p blob; do
    [ -f "$root/$p" ] && [ "$root/$p" -nt "$file" ] || continue
    [ "$(git -C "$root" hash-object "$root/$p")" = "$blob" ] && echo "$root/$p"
  done < <(tail -n +2 "$file")
}

# Puts back every guarded file in a snapshot's checkout that changed, and names each one.
# Source a move or a refactor leaves behind. What checks it (a test, a lint rule, the lint config) is
# not the agent's to delete.
deletable() {
  [[ "$1" =~ ^(src|app)/ && ! "$1" =~ \.test\.tsx?$ ]]
}

rollback() {
  local file="$1" root p blob head state kept after_list merging=""
  local -A before=() after=() unmerged=()
  root="$(head -1 "$file")"
  while read -r state; do
    [ -e "$state" ] && merging=1
  done < <(git -C "$root" rev-parse --path-format=absolute --git-path MERGE_HEAD \
    --git-path CHERRY_PICK_HEAD --git-path REVERT_HEAD --git-path rebase-merge --git-path rebase-apply)
  if [ -n "$merging" ]; then
    while read -r p; do unmerged[$p]=1; done < <(git -C "$root" -c core.quotePath=false diff --name-only --diff-filter=U)
  fi
  # What a red `refactor.mjs close` put back is its rollback, not a write: it is let through once.
  local record
  local -A restored=()
  record="$(git -C "$root" rev-parse --path-format=absolute --git-path refactor-window-restored)"
  if [ -f "$record" ]; then
    while IFS=$'\t' read -r p blob; do [ -n "$p" ] && restored[$p]="$blob"; done <"$record"
    rm -f "$record"
  fi
  while IFS=$'\t' read -r p blob; do before[$p]="$blob"; done < <(tail -n +2 "$file")
  # A config the command removed or emptied leaves nothing to compare against: judge nothing.
  after_list="$(hashes "$root")" || return
  while IFS=$'\t' read -r p blob; do [ -n "$p" ] && after[$p]="$blob"; done <<<"$after_list"
  local -a judged=()
  local moved=""
  while read -r p; do
    [ -n "$p" ] || continue
    [ "${before[$p]:-}" = "${after[$p]:-}" ] && continue
    head="$(git -C "$root" rev-parse -q --verify "HEAD:$p" 2>/dev/null)"
    [ "${after[$p]:-}" = "$head" ] && continue
    [ -n "${restored[$p]+set}" ] && [ "${restored[$p]}" = "${after[$p]:-}" ] && continue
    if [ -n "$merging" ]; then
      [ -n "${unmerged[$p]:-}" ] && continue
      [ "${after[$p]:-}" = "$(git -C "$root" rev-parse -q --verify ":$p" 2>/dev/null)" ] && continue
    fi
    judged+=("$p")
    [ -z "${after[$p]:-}" ] && deletable "$p" || moved=1
  done < <(printf '%s\n' "${!before[@]}" "${!after[@]}" | sort -u)
  # Deletions alone stand. Beside a write that is rolled back they may be a move's other end, and
  # would lose the file at both.
  [ -n "$moved" ] || return
  for p in "${judged[@]}"; do
    kept=""
    deleted=""
    [ -f "$root/$p" ] || deleted=1
    [ -f "$root/$p" ] && kept="$(git -C "$root" hash-object -w "$root/$p")"
    if [ -n "${before[$p]:-}" ]; then
      mkdir -p "$(dirname "$root/$p")"
      git -C "$root" cat-file blob "${before[$p]}" >"$root/$p"
    else
      rm -f "$root/$p"
    fi
    # Staged too: unstage it, or the next commit records what was just rolled back.
    if [ -n "$kept" ] && [ "$(git -C "$root" rev-parse -q --verify ":$p" 2>/dev/null)" = "$kept" ]; then
      git -C "$root" reset -q -- "$p"
    fi
    echo "$root/$p${kept:+ (the Bash version is kept: git cat-file -p $kept)}${deleted:+ (deleted)}"
  done
}

mode="${1:-}"
case "$mode" in
  globs)
    globs "$2"
    exit 0
    ;;
  hashes)
    # refactor.mjs snapshots the guarded files by this, so the window and the guard share one set.
    hashes "$2" "${@:3}"
    exit
    ;;
esac
if ! command -v jq >/dev/null; then
  echo "No jq, so a Bash write to production code cannot be caught: install jq." >&2
  exit 2
fi
{
  IFS= read -r -d '' id
  IFS= read -r -d '' cwd
  IFS= read -r -d '' command
} < <(jq -j '(.tool_use_id // ""), "\u0000", (.cwd // ""), "\u0000", (.tool_input.command // ""), "\u0000"')
[ -n "$id" ] || exit 0
snapshot="${TMPDIR:-/tmp}/bash-write-guard/$id"

case "$mode" in
  pre)
    formatter='^[[:space:]]*(npx[[:space:]]+|node_modules/\.bin/)?(prettier[[:space:]].*--write|eslint[[:space:]].*--fix)'
    if [[ "$command" =~ $formatter && ! "$command" =~ [\;\&\|\<\>\`\$] && "$command" != *$'\n'* ]]; then
      exit 0
    fi
    # A snapshot whose post never ran (the command was denied) is pruned after a day.
    find "${snapshot%/*}" -mindepth 1 -maxdepth 1 -mmin +1440 -exec rm -rf {} + 2>/dev/null
    mkdir -p "$snapshot"
    while read -r root; do
      { echo "$root" && hashes "$root" -w; } >"$snapshot/${root//\//%}"
      # A dotfile, which the loops over the snapshots pass by: how far HEAD has moved, for `touched`.
      git -C "$root" reflog HEAD 2>/dev/null | wc -l >"$snapshot/.${root//\//%}.reflog"
    done < <(roots)
    ;;
  post)
    [ -d "$snapshot" ] || exit 0
    # A checkout the command removed (`git worktree remove`) holds nothing to roll back: forgotten.
    for file in "$snapshot"/*; do
      [ -d "$(head -1 "$file")" ] || rm -f "$file" "${file%/*}/.${file##*/}.reflog"
    done
    # A repository the command broke shows every file as changed, and a rollback there would
    # revert the session's own work besides (#242): stop, and say so.
    broken="$(for file in "$snapshot"/*; do
      root="$(head -1 "$file")"
      if [ "$(git -C "$root" rev-parse --is-bare-repository 2>/dev/null)" != false ] ||
        ! git -C "$root" status --porcelain >/dev/null 2>&1; then
        echo "$root"
      fi
    done)"
    if [ -n "$broken" ]; then
      rm -rf "$snapshot"
      {
        echo "Git is broken in these checkouts since the command ran: the repository is bare, or git fails there."
        sed 's/^/  /' <<<"$broken"
        echo "Nothing was rolled back. Repair it before anything else: \`git config core.bare false\` if it was"
        echo "set, then \`git status\` and \`git log\` for a commit the command made."
      } >&2
      exit 2
    fi
    # Before the rollback, which writes what it puts back and would look the same.
    restored="$(for file in "$snapshot"/*; do touched "$file"; done)"
    changed="$(for file in "$snapshot"/*; do rollback "$file"; done)"
    rm -rf "$snapshot"
    if [ -n "$restored" ] && [ -z "$changed" ]; then
      {
        echo "Written through Bash and put back, which probity never sees:"
        sed 's/^/  /' <<<"$restored"
        echo "Production code is not edited by Bash even for a moment: a mutant's red runs from a copy"
        echo "(rn-dev, Test strategy), and a change goes in with Edit or Write."
      } >&2
      exit 2
    fi
    [ -n "$changed" ] || exit 0
    {
      echo "Rolled back production code written through Bash, which probity never sees:"
      sed 's/^/  /' <<<"$changed"
      echo "Change these with Edit or Write, so probity can judge the change."
      if grep -q ' (deleted)$' <<<"$changed"; then
        gone="$(sed -n 's/^\(.*\) (deleted)$/\1/p' <<<"$changed")"
        # What only the user deletes: a test, a lint rule, the lint config. A source file Bash may delete
        # (nothing else rolled back with it), so one listed here was put back only because it was deleted
        # beside one of those (#375: nine sources and five tests in one `rm`, all fourteen rolled back).
        theirs="$(grep -E '\.test\.tsx?$|/eslint-rules/|/eslint\.config\.js$' <<<"$gone" || true)"
        ours="$(grep -vE '\.test\.tsx?$|/eslint-rules/|/eslint\.config\.js$' <<<"$gone" || true)"
        if [ -n "$theirs" ] && [ -n "$ours" ]; then
          echo "Source files were put back only because the command deleted a test beside them: delete the"
          echo "sources alone, in a command of their own, with no test file in it:"
          sed 's/^/  /' <<<"$ours"
          gone="$theirs"
        fi
        echo "Edit and Write cannot delete. Stop and ask the user to run this, before building on it: print"
        echo "it as \`! <command>\` for them to type, end your turn, and check \`git status\` when they come back"
        echo "(an answer of 'done' to a question is not the command run):"
        sed 's/^/  rm /' <<<"$gone"
      fi
    } >&2
    exit 2
    ;;
esac
