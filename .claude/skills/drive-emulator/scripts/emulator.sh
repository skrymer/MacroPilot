#!/usr/bin/env bash
# Makes the Android emulator ready to be driven, and prints its serial as the last line.
#
#   emulator.sh [avd]    boots the first AVD there is when none runs, or the one named
#   CAMERA_IMAGE=<png> emulator.sh   boots it with the back camera showing that image (ADR 0017);
#                                    with none named, e2e/images/skyr-5711953068881.png
#
# Metro is looked for on METRO_PORT, 8081 when unset, and has to be this checkout's: another's would
# serve another app's code.
#
# Boots nothing beside another checkout's mutation run, or with too little memory.
#
# Stops, saying what is missing, rather than carry on: a probe on no app, or on a bundle from a
# Metro that is not there, reads as a finding about the code.
set -euo pipefail

sdk=${ANDROID_HOME:-$HOME/Android/Sdk}
export PATH="$sdk/platform-tools:$sdk/emulator:$PATH"
app=com.skrymer.macropilot
port=${METRO_PORT:-8081}
root=$(cd "$(dirname "$0")/../../../.." && pwd)
stop() { echo "emulator.sh: $1" >&2; exit 1; }

command -v adb >/dev/null || stop "no adb under $sdk; set ANDROID_HOME"

running() { adb devices | awk '/^emulator-[0-9]+\tdevice$/ { print $1; exit }'; }

# The back camera shows CAMERA_IMAGE when set, so a scan decodes with no person (ADR 0017). The
# emulator reads it once, at boot.
camera=()
if [ -n "${CAMERA_IMAGE:-}" ]; then
  [ -f "$CAMERA_IMAGE" ] || stop "no camera image at $CAMERA_IMAGE"
  camera=(-camera-back "imagefile:$CAMERA_IMAGE")
fi

# An emulator a session booted and never shut down, because it crashed, is stopped first.
node "$root/.claude/hooks/owned-procs.mjs" sweep || true
serial=$(running)
if [ -n "$serial" ] && [ ${#camera[@]} -gt 0 ] &&
  ! pgrep -f -- "-camera-back imagefile:$CAMERA_IMAGE( |$)" >/dev/null; then
  stop "$serial is running without $CAMERA_IMAGE on its camera, which is read at boot; shut it down first (adb emu kill)"
fi
if [ -z "$serial" ]; then
  # The machine is shared between sessions, and an emulator takes about 4 GB.
  for pid in $(pgrep -f 'stryker run' || true); do
    owner=$(readlink "/proc/$pid/cwd" || true)
    case $owner in
      '' | "$root" | "$root"/*) ;;
      *) stop "Stryker is running in $owner; ask before booting beside it" ;;
    esac
  done
  free=$(awk '/^MemAvailable/ { print int($2 / 1048576) }' "${MEMINFO:-/proc/meminfo}")
  [ "$free" -ge 6 ] || stop "$free GB of memory to spare; an emulator and Metro need 6"
  avd=${1:-$(emulator -list-avds | grep -v '^INFO' | head -1)}
  [ -n "$avd" ] || stop "no AVD exists; create one first"
  # Booted with no image named, the camera shows the Skyr barcode the scan flows decode: on #327 and
  # #487 a suite ran on an emulator showing another, and its real-decode flows failed.
  [ ${#camera[@]} -gt 0 ] || camera=(-camera-back "imagefile:$root/e2e/images/skyr-5711953068881.png")
  log=$(mktemp -t emulator-XXXX.log)
  echo "emulator.sh: booting $avd, logging to $log"
  # Cold, from the AVD's own disk: a saved state loaded would put the disk back to it. Nothing wipes it.
  setsid emulator -avd "$avd" -no-window -no-audio -no-boot-anim -no-snapshot-load -no-snapshot-save \
    "${camera[@]}" >"$log" 2>&1 </dev/null &
  # Shut down with the session that booted it (owned-procs.mjs).
  node "$root/.claude/hooks/owned-procs.mjs" record $! emulator || true
  for _ in $(seq 60); do serial=$(running); [ -n "$serial" ] && break; sleep 2; done
  [ -n "$serial" ] || stop "$avd did not appear within 2 minutes; see $log"
  fresh=1
fi

booted() { [ "$(adb -s "$serial" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; }
for _ in $(seq 90); do booted && break; sleep 2; done
booted || stop "$serial did not finish booting within 3 minutes"

# The AVD's disk keeps the text size and appearance a session left it at, and a cold boot loads them:
# booted here, it starts at the default size and in light, which the flows and the default photos assume.
if [ -n "${fresh:-}" ]; then
  adb -s "$serial" shell settings put system font_scale 1.0
  adb -s "$serial" shell cmd uimode night no >/dev/null
fi

# A screen asleep has no accessibility tree to read, so a flow fails at its first step. WAKEUP does
# nothing to a screen awake, where POWER would put it to sleep.
adb -s "$serial" shell input keyevent KEYCODE_WAKEUP
adb -s "$serial" shell wm dismiss-keyguard

# A driving session this checkout left open owns the device, and a flow run after it is refused at its
# first launch (#421: 3 of 3). Closing it is harmless when there is none.
(cd "$root" && npx agent-device close >/dev/null 2>&1) || true

adb -s "$serial" shell pm path "$app" >/dev/null 2>&1 ||
  stop "$app is not installed on $serial; build and install it (rn-dev, Commands)"

curl -fsS -m 5 "http://localhost:$port/status" 2>/dev/null | grep 'packager-status:running' >/dev/null ||
  stop "no Metro on port $port; start it with the debug skill"
owner=$(readlink "/proc/$(lsof -ti tcp:"$port" -sTCP:LISTEN | head -1)/cwd" || true)
[ "$owner" = "$root" ] || stop "the Metro on port $port is ${owner:-unknown}'s, not $root's; use METRO_PORT"
adb -s "$serial" reverse "tcp:$port" "tcp:$port" >/dev/null

echo "$serial"
