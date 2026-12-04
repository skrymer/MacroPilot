#!/usr/bin/env bash
# Keeps a golden copy of an AVD, to put it back as it was after a wipe or on a new machine. It was
# made for a Google account the system scanner needed (ADR 0016); our own scanner needs none (ADR
# 0017), and the copy still holds the AVD as it was saved.
#
#   golden.sh save [avd]      copies the AVD's folder, its disk included, to the golden copy
#   golden.sh restore [avd]   puts the golden copy back in place of the AVD's folder
#
# The AVD is the first there is when none is named. The golden copy lives in GOLDEN_HOME,
# ~/.android/golden when unset, outside every checkout: it may hold a signed-in Google account.
#
# Refuses while the AVD runs: its disk is being written, so a copy of it, or a copy over it, is torn.
set -euo pipefail

sdk=${ANDROID_HOME:-$HOME/Android/Sdk}
export PATH="$sdk/emulator:$PATH"
avds=${ANDROID_AVD_HOME:-$HOME/.android/avd}
golden=${GOLDEN_HOME:-$HOME/.android/golden}
stop() { echo "golden.sh: $1" >&2; exit 1; }

what=${1:-}
case $what in save | restore) ;; *) stop "say save or restore" ;; esac
avd=${2:-$(emulator -list-avds | grep -v '^INFO' | head -1)}
[ -n "$avd" ] || stop "no AVD exists; create one first"
[ -d "$avds/$avd.avd" ] || stop "no AVD folder at $avds/$avd.avd"
! pgrep -f -- "-avd $avd( |$)" >/dev/null || stop "$avd is running; shut it down first (adb emu kill)"

# Copied beside its place and then moved in, so an interrupted copy never stands as the real one.
replace() {
  local from=$1 to=$2
  rm -rf "$to.new"
  mkdir -p "$(dirname "$to")"
  cp -a --reflink=auto "$from" "$to.new"
  # A lock copied with the disk would stop the AVD booting from it.
  find "$to.new" -name '*.lock' -delete
  rm -rf "$to.old"
  [ ! -e "$to" ] || mv "$to" "$to.old"
  mv "$to.new" "$to"
  rm -rf "$to.old"
}

if [ "$what" = save ]; then
  replace "$avds/$avd.avd" "$golden/$avd.avd"
  echo "golden.sh: saved $avd to $golden/$avd.avd"
else
  [ -d "$golden/$avd.avd" ] || stop "no golden copy of $avd in $golden; save one first"
  replace "$golden/$avd.avd" "$avds/$avd.avd"
  echo "golden.sh: restored $avd from $golden/$avd.avd"
fi
