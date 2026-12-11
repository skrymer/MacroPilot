#!/usr/bin/env bash
# The SessionStart hook on a compaction: what it prints is added to the resumed session's context.
# A compaction forgets which files were read, so the first Edit of each fails with *File has not been
# read yet*; a sentence in rn-dev did not stop it (LEDGER rows 21, 164, 187).
set -euo pipefail
echo 'The conversation was just compacted: every file is unread. Read a file (offset and limit for a part) before you Edit or Write it.'
