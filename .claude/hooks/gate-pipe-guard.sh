#!/usr/bin/env bash
# PreToolUse on Bash, two refusals.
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
[[ "$command" =~ (git[[:space:]]+(commit|push)|jest|npm) ]] || exit 0

code="$(perl -0pe '
  s/<<-?\s*(["\x27]?)(\w+)\1([^\n]*)\n.*?\n\s*\2(?=\s|\z)/$3/gs;
  s/\x27[^\x27]*\x27//g;
  s/"(?:[^"\\]|\\.)*"//gs;
' <<<"$command")"

filter='\|&?[[:space:]]*(tail|head|grep)\b'

if [[ "$code" =~ git[[:space:]]+(commit|push) ]] && ! [[ "$code" =~ pipefail ]]; then
  gate='(npx[[:space:]]+(jest|tsc|eslint|prettier|expo)|(^|[^[:alnum:]_/.-])jest|npm[[:space:]]+(test|run|ci|t)|git[[:space:]]+push)'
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

dir="$(jq -r '.cwd // empty' <<<"$input")"
dir="${dir:-${CLAUDE_PROJECT_DIR:-$PWD}}"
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
