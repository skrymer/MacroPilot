#!/usr/bin/env bash
# PreToolUse on Bash, fourteen refusals (3 to 14 are below, beside their checks).
#
# 1. A command that commits or pushes may not pipe a gate into tail, head or grep. The pipe's status is
#    the filter's, so a failing suite commits, and a refused push loses the reason. `set -e` does not
#    help; `pipefail` does, and is let through.
# 2. A test run may not be piped into tail, head or grep while a file under probity's globs
#    (probity.config.ts) differs from HEAD. Probity judges the next write from the transcript, so a
#    red cut to a summary line is no red (#223: `npx jest src/storage 2>&1 | grep -E "^Tests:|●" |
#    head -4` before a write probity then refused). `pipefail` keeps the status, not the text, so it
#    does not let this one through.
#
# What is quoted or in a heredoc is data, such as a commit message that talks of this, and is not read.
# It catches slipped discipline, not an adversary.
set -uo pipefail

input="$(cat)"
# Every Bash call passes here, so the guard against a pattern that matches its own shell runs from here.
"$(dirname "${BASH_SOURCE[0]}")/self-match-guard.sh" <<<"$input" || exit 2

command="$(jq -r '.tool_input.command // empty' <<<"$input")"

code="$(perl -0pe '
  s/<<-?\s*(["\x27]?)(\w+)\1([^\n]*)\n.*?\n\s*\2(?=\s|\z)/$3/gs;
  s/\x27[^\x27]*\x27//g;
  s/"(?:[^"\\]|\\.)*"//gs;
' <<<"$command")"

# 8. A Prettier write goes alone: the Bash guard rolls back a file Bash changed unless Prettier is the
#    only command, so a chained one is undone with the command it rode on (#323, #324 and #327 each
#    sent one, and the rule was in rn-dev's *Gotchas*).
if grep -Eq 'prettier[^;&|]*(--write|[[:space:]]-w\b)' <<<"$code" &&
  { grep -Eq '(&&|\|\||;|\|)' <<<"$code" || [[ "$(grep -c . <<<"$code")" -gt 1 ]]; }; then
  {
    echo "A Prettier write is sent alone: npx prettier --write <absolute path>, in a command of its own, with no cd before it."
    echo "Chained with others, the Bash guard rolls the file back with them."
  } >&2
  exit 2
fi

# 9. A Bash command that writes a file probity guards (src/, app/, eslint-rules/) is refused before it
#    runs: bash-write-guard.sh rolls it back after, which costs the run and once left a file half
#    changed (four rollbacks across epic 5: python on a test, `sed -i` on a source, `cat >>` on a lint
#    rule's test). An in-place sed or perl, a redirect into such a path and a tee into one are the
#    ways seen; what a quoted string or a heredoc body writes is data, and is not read here. The flags
#    may hold a digit (`perl -0pi`), and the target may be a variable a loop over such paths sets (#395).
GUARDED_PATH='(^|[[:space:]=])(\./)?(src|app|eslint-rules)/[^[:space:];&|]*'
IN_PLACE='(sed|perl)[^;&|]*[[:space:]]-[a-zA-Z0-9]*i[a-zA-Z0-9]*[[:space:]]'
if grep -Eq "$IN_PLACE[^;&|]*$GUARDED_PATH" <<<"$code" ||
  { grep -Eq "$IN_PLACE" <<<"$code" &&
    grep -Eq "for[[:space:]]+[a-zA-Z_]+[[:space:]]+in[^;]*$GUARDED_PATH" <<<"$code"; } ||
  grep -Eq ">>?[[:space:]]*(\./)?(src|app|eslint-rules)/" <<<"$code" ||
  grep -Eq 'tee([[:space:]]+-[a-zA-Z]+)*[[:space:]]+(\./)?(src|app|eslint-rules)/' <<<"$code"; then
  {
    echo "This writes a file under src/, app/ or eslint-rules/ through Bash, which probity never sees, and the"
    echo "Bash guard would roll it back after the run. Change it with Edit or Write, so probity can judge it."
  } >&2
  exit 2
fi

# 10. A script handed to python or node that writes such a file is refused too (#389: a python heredoc wrote
#     app/ and eslint-rules/ three times, each rolled back). Its body is the one place 9 does not read: a
#     write whose target is a guarded path, given or held in a name set to one (open(p, 'w'),
#     writeFileSync, appendFileSync, write_text). A script reading source and writing elsewhere goes.
if [[ "$command" =~ (python3?|node)[[:space:]] ]] &&
  perl -0ne '
    my $g = q{(?:\./)?(?:src|app|eslint-rules)/};
    my %v; $v{$1} = 1 while /(\w+)\s*=\s*(?:Path\()?\s*["\x27]$g/g;
    my $t = join("|", (map { quotemeta } keys %v), "[\"\x27]$g", "Path\\(\\s*[\"\x27]$g");
    exit 0 if /open\(\s*(?:$t)[^,)]*,\s*["\x27][wa]/;
    exit 0 if /(?:writeFileSync|appendFileSync)\(\s*(?:$t)/;
    exit 0 if /(?:$t)[^\n]*?\.write_text\(/;
    exit 1' <<<"$command"; then
  {
    echo "This script writes a file under src/, app/ or eslint-rules/ through Bash, which probity never sees, and"
    echo "the Bash guard would roll it back after the run. Change it with Edit or Write, so probity can judge it."
  } >&2
  exit 2
fi

# 11. A file the session edits is read with Read, not cat, head, tail or sed -n: the Edit tool counts only
#     what Read gave it, and refuses the edit after (*File has not been read yet*: 14 failed Edits in epic
#     6's bug bash, ten in #284, though rn-dev said so).
if grep -Eq '(^|[;&|(])[[:space:]]*(cat|head|tail|sed[[:space:]]+-n)[^;&|]*[[:space:]](\./)?(src|app|eslint-rules|tests|e2e)/' <<<"$code"; then
  {
    echo "This reads a source, test or flow file through Bash, which leaves it unread for the Edit tool."
    echo "Read it with Read (offset and limit for a part), then edit."
  } >&2
  exit 2
fi

[[ "$command" =~ (git[[:space:]]+(commit|push)|git[[:space:]]+(-C[[:space:]]+[^[:space:]]+[[:space:]]+)?worktree[[:space:]]+add|gh[[:space:]]+pr[[:space:]]+create|jest|npm|mutant-red|stryker) ]] || exit 0

# The checkout a command runs in: the guarded one it cds into first, as a session in the main checkout
# runs its worktree's commands (epic 6's bug bash, where refusal 2 read the clean main checkout and never
# fired), or else the session's own.
checkout() {
  local d
  d="$(perl -ne 'if (/^\s*cd\s+["\x27]?([\/~][^\s"\x27;&|]*)/) { print $1; exit }' <<<"$command")"
  d="${d/#\~/$HOME}"
  if [[ -n "$d" && -f "$d/probity.config.ts" ]]; then
    echo "$d"
    return
  fi
  d="$(jq -r '.cwd // empty' <<<"$input")"
  echo "${d:-${CLAUDE_PROJECT_DIR:-$PWD}}"
}

filter='\|&?[[:space:]]*(tail|head|grep)\b'

# 12. npm ci never runs under this checkout's Metro: it empties node_modules first, so the Metro serves
#     404s and whatever leans on it dies (#487: a 37-minute suite killed).
if grep -Eq '(^|[;&|(])[[:space:]]*npm[[:space:]]+ci\b' <<<"$code"; then
  metro="$("$(dirname "${BASH_SOURCE[0]}")/checkout-metro.sh" "$(checkout)")"
  if [[ -n "$metro" ]]; then
    {
      echo "npm ci empties node_modules under this checkout's Metro, which then serves 404s."
      echo "Stop it first (kill by pid, never pkill -f), then run npm ci:"
      awk '{ print "  " $1 }' <<<"$metro"
    } >&2
    exit 2
  fi
fi

# 13. No new worktree while a clean one stands whose HEAD origin/main already holds: each holds about
#     2.4 GB of node_modules, and on #492 merged slices' worktrees filled the disk twice (the user's
#     word, 14 December 2026). The main checkout, the list's first, is never one to remove.
if grep -Eq '(^|[;&|(])[[:space:]]*git([[:space:]]+-C[[:space:]]+[^[:space:]]+)?[[:space:]]+worktree[[:space:]]+add\b' <<<"$code"; then
  stale=()
  while read -r tree; do
    [[ -d "$tree" ]] || continue
    git -C "$tree" merge-base --is-ancestor HEAD origin/main 2>/dev/null || continue
    [[ -z "$(git -C "$tree" status --porcelain 2>/dev/null)" ]] && stale+=("$tree")
  done < <(git -C "$(checkout)" worktree list --porcelain 2>/dev/null | sed -n 's/^worktree //p' | tail -n +2)
  if [[ ${#stale[@]} -gt 0 ]]; then
    {
      echo "Remove each clean worktree origin/main already holds before making another (memory remove-merged-worktrees):"
      printf '  git worktree remove %s\n' "${stale[@]}"
    } >&2
    exit 2
  fi
fi

# 6. A commit or push never skips the repo's hooks: on #283 `git commit --no-verify` would have parked
#    a red test past the pre-commit gate, and only auto mode's classifier stopped it. Skipping them
#    is the user's call, made by the user.
if grep -Eq 'git[[:space:]]+(commit|push)[^;&|]*[[:space:]](--no-verify|-[A-Za-z]*n[A-Za-z]*)\b' <<<"$code"; then
  {
    echo "A commit or push here skips the repo's hooks (--no-verify, or commit's -n)."
    echo "That is the user's call: ask them, or fix what the hook refuses."
  } >&2
  exit 2
fi

# 14. Code is committed through commit-green.sh, which runs its tests and both typechecks first: on
#     #561 fourteen commits went in by hand, one with tsc known red. A commit by hand passes while
#     only prose differs from HEAD, and so does the one that concludes a merge, whose code passed its
#     own pull request's gates.
if grep -Eq '(^|[;&|(])[[:space:]]*git([[:space:]]+-C[[:space:]]+[^[:space:]]+)?[[:space:]]+commit\b' <<<"$code"; then
  here="$(checkout)"
  gitdir="$(git -C "$here" rev-parse --absolute-git-dir 2>/dev/null)"
  if [[ -n "$gitdir" && ! -e "$gitdir/MERGE_HEAD" ]] &&
    [[ -n "$(git -C "$here" status --porcelain -- app src e2e eslint-rules tests 2>/dev/null)" ]]; then
    {
      echo "Code differs from HEAD: commit it through commit-green.sh, which runs its tests and tsc first:"
      echo "  git add <files> && .claude/hooks/commit-green.sh \"<message>\" <test path>..."
    } >&2
    exit 2
  fi
fi

# 7. A post-mortem's pull request carries its rows in the ledger (post-mortem, step 5): #313 applied
#    five lessons and wrote none, so the next epic's post-mortem could not see they came up before.
if grep -Eq 'gh[[:space:]]+pr[[:space:]]+create' <<<"$code"; then
  here="$(checkout)"
  branch="$(git -C "$here" rev-parse --abbrev-ref HEAD 2>/dev/null)"
  if [[ "$branch" == post-mortem-* ]] &&
    ! git -C "$here" diff --name-only origin/main...HEAD 2>/dev/null | grep -x '.claude/skills/post-mortem/LEDGER.md' >/dev/null; then
    {
      echo "This post-mortem's branch leaves out .claude/skills/post-mortem/LEDGER.md."
      echo "Add a row for each lesson, applied or not, before opening its pull request (post-mortem, step 5)."
    } >&2
    exit 2
  fi
  # A lesson seen again goes to a test, script or hook now (post-mortem, *On an epic*), or to the user when it
  # loosens a gate. Five epic-5 rows said "broken again" and deferred it, so a new row that does is refused.
  # A row passes when this branch changes a test, script or hook it names, or when it carries the user's
  # answer: epic 5's rows 83, 84 and 89 mentioned a script, built none, and sat at "none yet" to its end.
  changed="$(git -C "$here" diff --name-only origin/main...HEAD 2>/dev/null)"
  deferred=""
  while IFS= read -r row; do
    [[ -n "$row" ]] || continue
    if grep -iq 'put to the user' <<<"$row" && grep -iqE 'who said|the user said|answered' <<<"$row"; then
      continue
    fi
    built=""
    while IFS= read -r named; do
      [[ -n "$named" ]] && grep -qE "(^|/)${named//./\\.}\$" <<<"$changed" && built=1
    done < <(grep -oE '[A-Za-z0-9_./-]+\.(test\.tsx?|mjs|sh|ts|js)\b' <<<"$row")
    [[ -n "$built" ]] || deferred+="$row"$'\n'
  done < <(git -C "$here" diff origin/main...HEAD -- .claude/skills/post-mortem/LEDGER.md 2>/dev/null |
    grep -E '^\+\|' |
    grep -iE 'broken again|second sighting|third sighting|recurred|came up again' || true)
  deferred="${deferred%$'\n'}"
  if [[ "$branch" == post-mortem-* && -n "$deferred" ]]; then
    {
      echo "A ledger row says a lesson came up again but names no test, hook or script, and does not put it to the user:"
      echo "$deferred" | cut -c1-160
      echo "A lesson seen again goes to a test, script or hook now: name its path in the row, or say 'Put to the user' for a loosening."
    } >&2
    exit 2
  fi
fi

# 3. A mutant's red or a Stryker run is read whole: on #222 a grep for *control* kept the control's
#    heading over the mutant's failure, and a real red was taken for a broken control.
if grep -Eq "(mutant-red\.sh|stryker[[:space:]]+run)[^|;&]*(&>?1?[^|;&]*)?(2>&1[^|;&]*)?${filter}" <<<"$code"; then
  {
    echo "A mutant's red or a Stryker run is piped into a filter, so it is not read whole."
    echo "Run it unpiped, or send it to a file and read the survivors from the report (survivors.mjs)."
  } >&2
  exit 2
fi

# 4. A post to the tracker after a push in the same command only when the push passed (&&): after
#    `;` or a new line it runs over a refused push, as on #220, whose PR said *pushed*.
if grep -Eq 'git[[:space:]]+push[^;&|]*(;|$)' <<<"$code" &&
  perl -0ne 'exit(/git\s+push[^;&|\n]*(;|\n)[^&]*?\bgh\s+(pr|issue)\b/s ? 0 : 1)' <<<"$code"; then
  {
    echo "A pull request or issue is posted after a push in the same command, whatever the push's status."
    echo "Check the push first: git push ...; echo \$? in one command, then gh in the next (or join them with &&)."
  } >&2
  exit 2
fi

# 5. A commit after a gate in the same command only when the gate passed (&&): after `;` or a new
#    line it commits over a red, as on #281, where `npm test > $L 2>&1; echo test=$?; ...; git add
#    ... && git commit` committed a slice with two Today tests red. A redirect's `&` is not a join.
if perl -0ne '
  s/\d*>&\d+|&>>?//g;
  exit(/(?:^|[;&|(]|\b(?:then|do|else))[ \t]*(?:\w+=\S*[ \t]+)*(?:(?:npx|yarn|pnpm)[ \t]+)?(?:(?:node_modules\/\.bin\/)?(?:jest|tsc|eslint)\b|npm[ \t]+(?:test|t|run[ \t]+(?:-s[ \t]+)?(?:test|typecheck|lint))\b)[^;&|\n]*(?:;|\n).*?\bgit\s+commit\b/ms ? 0 : 1)
' <<<"$code"; then
  {
    echo "A commit follows a gate in the same command, whatever the gate's status."
    echo "Check the gate's status first: npx jest >\"\$log\" 2>&1; echo \$? in one command, then commit in the next (or join them with &&)."
  } >&2
  exit 2
fi

if [[ "$code" =~ git[[:space:]]+(commit|push) ]] && ! [[ "$code" =~ pipefail ]]; then
  # The repo's own sign-off scripts are gates too: on #560 a refactor window's close piped into tail
  # refused, and the commit after it went in.
  gate='(npx[[:space:]]+(jest|tsc|eslint|prettier|expo)|(^|[^[:alnum:]_/.-])jest|npm[[:space:]]+(test|run|ci|t)|git[[:space:]]+push|(refactor|charters)\.mjs)'
  if grep -Eq "${gate}[^|;&]*(&>?1?[^|;&]*)?(2>&1[^|;&]*)?${filter}" <<<"$code"; then
    {
      echo "A gate is piped into a filter in a command that commits or pushes, so its own status is lost."
      echo "Send its output to a file and check the status: npx jest >\"\$log\" 2>&1; echo \$?"
      echo "A push that fails and then passes is a flake: find it before anything else."
    } >&2
    exit 2
  fi
fi

# A test run at a command's head: after the start, a separator or a subshell, past any assignments.
run='(^|[;&|(]|\b(then|do|else))[[:space:]]*([A-Za-z_][A-Za-z0-9_]*=[^[:space:]]*[[:space:]]+)*((npx|yarn|pnpm)[[:space:]]+)?((node_modules/\.bin/)?jest|npm[[:space:]]+(test|t|run[[:space:]]+test))\b'
grep -Eq "${run}[^|;&]*(&>?1?[^|;&]*)?(2>&1[^|;&]*)?${filter}" <<<"$code" || exit 0

dir="$(checkout)"
changed="$(git -C "$dir" status --porcelain --untracked-files=all 2>/dev/null |
  sed -E 's/^.. //; s/.* -> //' |
  grep -E '^((src|app)/.*\.tsx?|eslint-rules/.*\.(js|ts)|eslint\.config\.js)$' |
  grep -vx 'app/design.tsx' | head -1)"
[[ -n "$changed" ]] || exit 0

{
  echo "A test run is piped into a filter while $changed differs from HEAD."
  echo "probity judges the next write from the run's whole output, and a red cut to a summary is no red."
  echo "Send it to a file, check the status, and read the failures from there: npx jest >\"\$log\" 2>&1; echo \$?"
} >&2
exit 2
