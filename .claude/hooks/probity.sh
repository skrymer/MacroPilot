#!/usr/bin/env bash
# PreToolUse: probity, run from the checkout the file being written is in. Probity finds its config
# from its working directory and anchors the config's `files` globs at the config's own directory.
# Claude Code runs a hook from the session's directory, so from a session started in the main
# checkout a worktree's `src/…` is judged by main's config, matches none of its globs, and every
# edit there goes through unjudged. Run from the file's own checkout, it is judged by that
# checkout's config. A file in no checkout is judged from the session's project as before.
set -uo pipefail

input="$(cat)"
file="$(jq -r '.tool_input.file_path // .tool_input.notebook_path // empty' <<<"$input")"

root="${CLAUDE_PROJECT_DIR:-$PWD}"
if [ -n "$file" ]; then
  # A Write may create the file's directory, so look from the nearest one that exists.
  dir="$(dirname "$file")"
  while [ ! -d "$dir" ]; do dir="$(dirname "$dir")"; done
  root="$(git -C "$dir" rev-parse --show-toplevel 2>/dev/null)" || root="${CLAUDE_PROJECT_DIR:-$PWD}"
fi

# An edit sent beside a refused one was written on the refused one's account, so it is refused
# unjudged: one that passes alone would build on a change that is not there. The rest of the
# refused edit's message is kept, by its tool calls' ids, in a file named after the transcript.
transcript="$(jq -r '.transcript_path // empty' <<<"$input")"
id="$(jq -r '.tool_use_id // empty' <<<"$input")"
refused=""
if [ -n "$transcript" ] && [ -n "$id" ]; then
  refused="${TMPDIR:-/tmp}/probity-refused-$(md5sum <<<"$transcript" | cut -c1-16)"
  if [ -f "$refused" ] && grep -qxF "$id" "$refused"; then
    echo "Refused unjudged: an edit in the same message was refused, and this one may build on it. Send it again on its own once that one is in." >&2
    exit 2
  fi
fi

# Each write's file as it stood before it, by tool call, so that a refusal can put back what the same
# message wrote before it (on #219 and #220 an edit sent before a refused one landed, and the next
# write built on half a change). A file that did not exist is kept as absent. A day old, it goes.
before=""
if [ -n "$transcript" ] && [ -n "$id" ] && [ -n "$file" ]; then
  before="${TMPDIR:-/tmp}/probity-before-$(md5sum <<<"$transcript" | cut -c1-16)"
  mkdir -p "$before"
  find "$before" -mindepth 1 -mmin +1440 -delete 2>/dev/null
  {
    echo "$file"
    if [ -f "$file" ]; then
      echo present
      cat "$file"
    else
      echo absent
    fi
  } >"$before/$id"
fi

# A refactor window open in the file's own checkout (refactor.mjs) lets a production write through
# unjudged: its close checks the refactor with the tests, the types and the lint, and rolls it back
# on any failure. A test is judged as ever, and so is everything once the window is 30 minutes old.
# REFACTOR_NOW, in seconds since the epoch, stands in for the clock in tests.
window="$(git -C "$root" rev-parse --path-format=absolute --git-path refactor-window 2>/dev/null)"
if [ -n "$file" ] && [ -f "$window" ] && [[ ! "$(basename "$file")" =~ \.test\. ]]; then
  opened="$(jq -r --arg root "$root" 'select(.root == $root) | .openedAt' "$window" 2>/dev/null)"
  if [ -n "$opened" ] && [ $((${REFACTOR_NOW:-$(date +%s)} - opened)) -lt 1800 ]; then
    echo "The refactor window let $file through unjudged; refactor.mjs close checks it." >&2
    exit 0
  fi
fi
# A window opened on its tests (`refactor.mjs open --tests`) lets a write to one of them through when
# test-refactor.mjs finds every test and assertion kept (#468; the user's word, 9 December 2026). Any
# other write to a test is judged as ever.
if [ -n "$file" ] && [ -f "$window" ] && [[ "$(basename "$file")" =~ \.test\. ]]; then
  named="$(jq -r --arg root "$root" --arg rel "${file#"$root"/}" \
    'select(.root == $root and .refactorsTests == true and (.tests | index($rel))) | .openedAt' "$window" 2>/dev/null)"
  if [ -n "$named" ] && [ $((${REFACTOR_NOW:-$(date +%s)} - named)) -lt 1800 ]; then
    if node "$(dirname "${BASH_SOURCE[0]}")/test-refactor.mjs" <<<"$input"; then
      echo "The refactor window let $file through unjudged: every test and assertion kept; refactor.mjs close reruns it." >&2
      exit 0
    fi
  fi
fi

cd "$root" || exit 2
if [ ! -x node_modules/.bin/probity ]; then
  echo "No probity in $root, so $file cannot be judged: run npm ci there." >&2
  exit 2
fi
# A use of what the file does not import is refused here, without probity's LLM call, which refused
# it four times an issue across epic 4 (#291). The checkout's own check, where it has one.
if [ -n "$file" ] && [ -f .claude/hooks/undefined-names.mjs ]; then
  node .claude/hooks/undefined-names.mjs <<<"$input" || exit 2
fi
# A function written whole when the last red was only its absence is refused here, without probity's
# LLM call, which refused one so on #487: that red licenses its stub alone. The checkout's own check.
if [ -n "$file" ] && [ -f .claude/hooks/stub-first.mjs ]; then
  node .claude/hooks/stub-first.mjs <<<"$input" || exit 2
fi
# A test file write with two tests HEAD lacks is refused here, without probity's LLM call, which
# refused it four times by #395's post-mortem. The checkout's own check, where it has one.
if [ -n "$file" ] && [ -f .claude/hooks/one-new-test.mjs ]; then
  node .claude/hooks/one-new-test.mjs <<<"$input" || exit 2
fi
# A new screen waits until DESIGN.md was read whole this session (the user's word, 8 December 2026,
# #389's post-mortem). The checkout's own check, where it has one.
if [ -n "$file" ] && [ -f .claude/hooks/design-read.mjs ]; then
  node .claude/hooks/design-read.mjs <<<"$input" || exit 2
fi
# A screen or component test waits until component-testing-best-practices was loaded since the last
# compaction (the user's word, 11 December 2026, #486). The checkout's own check, where it has one.
if [ -n "$file" ] && [ -f .claude/hooks/testing-skill.mjs ]; then
  node .claude/hooks/testing-skill.mjs <<<"$input" || exit 2
fi
# A new test waits while the branch holds source it added that copies other source (the user's word,
# 8 December 2026, "port the hook"; #390's post-mortem). The checkout's own gate, where it has one.
if [ -n "$file" ] && [ -f .claude/hooks/duplication-gate.mjs ]; then
  node .claude/hooks/duplication-gate.mjs <<<"$input" || exit 2
fi
# One unchanged resend of a refused write goes through when the session has read the file since (the
# user's word, 7 December 2026, after #373: probity refused a one-word change on a premise a Read of
# `useDiscard` disproved). The same write, the same file, a Read of it after the refusal: let through
# unjudged, once. A second refusal of it stands, for the user. A write that differs is judged as ever.
resent=""
if [ -n "$file" ] && [ -n "$transcript" ] && [ -f "$transcript" ]; then
  denied_dir="${TMPDIR:-/tmp}/probity-denied-$(md5sum <<<"$transcript" | cut -c1-16)"
  mkdir -p "$denied_dir"
  find "$denied_dir" -mindepth 1 -mmin +1440 -delete 2>/dev/null
  sig="$(jq -cS '[.tool_name, .tool_input]' <<<"$input" | md5sum | cut -c1-16)"
  seen="$(cat "$denied_dir/$sig" 2>/dev/null || true)"
  if [ -n "$seen" ] && [ "$seen" != used ] &&
    tail -n +$((seen + 1)) "$transcript" |
      jq -e --arg f "$file" 'select(.type == "assistant") | .message.content[]? | select(.type == "tool_use" and .name == "Read" and .input.file_path == $f)' >/dev/null 2>&1; then
    echo used >"$denied_dir/$sig"
    echo "$file was resent once, unchanged, after a Read of it since probity refused it, and is let through unjudged (the user's word, 7 December 2026). A second refusal of it stands." >&2
    exit 0
  fi
fi
# Claude Code lets a write through on any exit but 2, so a probity that crashed would wave every
# edit through unjudged. Only its own verdicts, allow (0) and refuse (2), pass as they are.
verdict="$(node_modules/.bin/probity --agent claude-code <<<"$input")"
status=$?
# A refusal is kept by its write's signature and the line of the transcript it stood at, for that resend.
# What was already let through once stays marked, so a second refusal is not offered a second resend.
if { [ "$status" = 2 ] || grep -q '"permissionDecision": *"deny"' <<<"$verdict"; } &&
  [ -n "${denied_dir:-}" ] && [ -n "${sig:-}" ] && [ "${seen:-}" != used ]; then
  at="$(grep -nF "\"id\":\"$id\"" "$transcript" 2>/dev/null | head -1 | cut -d: -f1)"
  [ -n "$at" ] && echo "$at" >"$denied_dir/$sig"
fi
# Probity refuses with exit 0 and a deny on stdout, not with exit 2: Claude Code reads either.
denied=""
if [ "$status" = 2 ] || grep -q '"permissionDecision": *"deny"' <<<"$verdict"; then denied=1; fi
if [ -n "$denied" ] && [ -n "$refused" ] && [ -f "$transcript" ]; then
  # Claude Code writes each block of a message as a line of its own, under the message's id.
  message="$(jq -r --arg id "$id" 'select(.type == "assistant") | select(any(.message.content[]?; .type == "tool_use" and .id == $id)) | .message.id' "$transcript" | head -1)"
  # A message not yet on disk names no writes: the list left by an earlier refusal is not this one's,
  # and put back a test file as it stood hours before (#283).
  if [ -n "$message" ]; then
    jq -r --arg m "$message" 'select(.message.id? == $m) | .message.content[]? | select(.type == "tool_use") | .id' "$transcript" >"$refused"
  else
    : >"$refused"
  fi
  # The message's writes before this one landed: each is put back as it stood. Those after it have
  # not run, and are refused unjudged above.
  if [ -n "$before" ] && [ -f "$refused" ]; then
    restored=""
    while read -r other; do
      [ "$other" != "$id" ] && [ -f "$before/$other" ] || continue
      target="$(sed -n 1p "$before/$other")"
      if [ "$(sed -n 2p "$before/$other")" = present ]; then
        tail -n +3 "$before/$other" >"$target"
      else
        rm -f "$target"
      fi
      rm -f "$before/$other"
      restored+="  $target"$'\n'
    done <"$refused"
    if [ -n "$restored" ]; then
      notice="$(printf 'Put back, written in the same message before this refused edit:\n%sSend each again once this one is in.' "$restored")"
      echo "$notice" >&2
      # On exit 0 Claude reads only the deny on stdout, so the notice rides in its reason too.
      if [ "$status" = 0 ]; then
        verdict="$(jq -c --arg n "$notice" '.hookSpecificOutput.permissionDecisionReason += "\n\n" + $n' <<<"$verdict" 2>/dev/null || printf '%s' "$verdict")"
      fi
    fi
  fi
fi
printf '%s' "$verdict"
case $status in
  0 | 2) exit "$status" ;;
  *)
    echo "probity failed (exit $status), so $file could not be judged: refusing the write." >&2
    exit 2
    ;;
esac
