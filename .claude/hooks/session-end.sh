#!/usr/bin/env bash
# The SessionEnd hook: stops the Metro and the emulator the ending session started
# (owned-procs.mjs, which reads the session's id from the hook's input on stdin).
set -euo pipefail
cd "$(dirname "$0")"
exec node owned-procs.mjs end
