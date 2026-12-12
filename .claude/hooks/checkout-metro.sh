#!/usr/bin/env bash
# Prints the `pid args` line of each Metro this checkout runs (its node_modules' expo start, or
# NativeWind's Metro), and nothing when there is none. Read by mutation-test's preflight.sh, which
# refuses a run beside one, and gate-pipe-guard.sh, which refuses npm ci under one.
#   checkout-metro.sh <checkout>
set -uo pipefail

ps -eo pid,args | grep -F "${1:?a checkout}/node_modules" | grep -E 'expo start|nativewind/dist/metro' | grep -v grep
exit 0
