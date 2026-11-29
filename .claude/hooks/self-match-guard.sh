#!/usr/bin/env bash
# PreToolUse on Bash: `pgrep -f` and `pkill -f` match a pattern against whole command lines, so a pattern
# typed into the command matches the shell running it: a wait loop on it never ends (it left a session
# idle an hour on #180) and a kill by it kills itself. A pattern with a bracket ([s]tryker) cannot match
# its own text, so it is let through.
#
# A heredoc's body is data, and so is a pgrep or pkill that does not start a command (one inside a quoted
# message): neither is read. It catches slipped discipline, not an adversary.
set -uo pipefail

command="$(jq -r '.tool_input.command // empty')"
code="$(perl -0pe 's/<<-?\s*(["\x27]?)(\w+)\1([^\n]*)\n.*?\n\s*\2(?=\s|\z)/$3/gs' <<<"$command")"

# Each pgrep or pkill that starts a command, whose flags hold -f, with what follows up to that command's end.
while IFS= read -r use; do
  pattern="${use#*-*f* }"
  if [[ "$pattern" != *"["* ]]; then
    {
      echo "pgrep -f and pkill -f match the shell running them, whose command line holds the pattern."
      echo "Bracket one letter so the pattern cannot match its own text: pgrep -f '[s]tryker run'."
    } >&2
    exit 2
  fi
done < <(perl -ne 'while (/(?:^|[;&|(`]|\b(?:while|until|do|then|if|!))\s*((?:pgrep|pkill)\s+-[[:alpha:]]*f[[:alpha:]]*\s+[^;|&\n]*)/g) { print "$1\n" }' <<<"$code")
exit 0
