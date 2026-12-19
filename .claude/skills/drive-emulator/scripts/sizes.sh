#!/usr/bin/env bash
# Photographs screens at the sizes ADR 0007 fixes, top to bottom, to be looked at.
#
#   sizes.sh <out-dir> <route>…      sizes.sh shots / design
#   sizes.sh <out-dir> <route>@<heading>   sizes.sh shots 'design@An empty list'
#
#   default      text 1.0, the device's own display size
#   text         text 2.0
#
# SIZES=text photographs one, while a screen or this script is being worked on. /verify owes
# SIZES=default on an issue, and both on an epic. A narrower screen is never checked.
#
# APPEARANCE=dark photographs in dark, each photo named `<route>-<size>-dark-<page>.png`; light is the
# default. The script sets the appearance at each size and puts light back, so one set in the device
# beforehand is undone: it took #110 a run of dark photos that came out light.
#
# Run emulator.sh first; METRO_PORT as there. Each size loads the bundle again, since Android recreates
# the activity when the text size changes. Every setting is put back on exit, however it ends. Exits 1
# when a screen could not be photographed whole.
set -euo pipefail

out=${1:?usage: sizes.sh <out-dir> <route>…}
shift
[ $# -gt 0 ] || { echo "usage: sizes.sh <out-dir> <route>…" >&2; exit 2; }
all="default text"
sizes=${SIZES:-$all}
for size in $sizes; do
  [[ " $all " == *" $size "* ]] || { echo "sizes.sh: no size $size; they are $all" >&2; exit 2; }
done
appearance=${APPEARANCE:-light}
case $appearance in
  light) night=no suffix= ;;
  dark) night=yes suffix=-dark ;;
  *) echo "sizes.sh: no appearance $appearance; they are light dark" >&2; exit 2 ;;
esac
mkdir -p "$out"
out=$(cd "$out" && pwd)
cd "$(dirname "$0")/../../../.."

export ANDROID_HOME=${ANDROID_HOME:-$HOME/Android/Sdk}
export PATH="$ANDROID_HOME/platform-tools:$PATH"
app=com.skrymer.macropilot
load="macropilot://expo-development-client/?url=http%3A%2F%2Flocalhost%3A${METRO_PORT:-8081}"

# In this checkout's own session, with the tool's chatter kept for when it fails.
log=$(mktemp -t sizes-XXXX.log)
ad() { npx agent-device "$@" --platform android >>"$log" 2>&1; }

restore() {
  adb shell settings put system font_scale 1.0
  adb shell wm density reset
  adb shell cmd uimode night no
  ad close
} >/dev/null 2>&1
trap restore EXIT

failed=0
miss() {
  echo "sizes.sh: $1 (see $log)" >&2
  failed=1
}

# The dev client's round Tools button floats at the top right, over whatever control a bar puts
# there: epic 4's photos showed it on Foods' Manage tags button, and the iPhone test met it. It is
# turned off in its own menu, as e2e/steps/start.yaml does; a release build has none.
tools_off() {
  # The gear is an image and a text both labelled Tools; the image is the one pressed.
  ad is exists 'role=image label="Tools"' >/dev/null 2>&1 || return 0
  ad press 'role=image label="Tools"' --settle >/dev/null || { miss "the Tools button would not open its menu"; return 0; }
  for _ in 1 2 3; do
    ad is exists 'label="Tools button"' >/dev/null 2>&1 && break
    ad scroll down --settle >/dev/null || true
  done
  ad press 'label="Tools button"' --settle >/dev/null || miss "the Tools button could not be turned off"
  adb shell input keyevent BACK
  ad wait text "Today" 10000 >/dev/null || true
}

# One section of an open screen, `<route>@<heading>`: scrolled down until the heading shows, then a
# photo there. The design page outruns twenty pages, and hand scrolls after a run photographed the
# dev client's launcher (#559). The heading is found by its role, then by its words alone: on #561 the
# About heading stood over an About row, and the words matched both. Android exposes no heading role:
# the design page's section titles are groups, and the About row's word is text (measured on #553).
section() {
  local size=$1 route=$2 heading=$3 slug
  slug=$(echo "$route@$heading" | sed 's#^/*##; s#[^A-Za-z0-9]#-#g')
  for _ in $(seq 60); do
    if ad is visible "role=heading text=\"$heading\" || role=group text=\"$heading\" || text=\"$heading\""; then
      ad screenshot "$out/$slug-$size$suffix-1.png" --normalize-status-bar || miss "no photo of $heading at $size"
      # A heading found at the screen's foot has its section under it: one more photo a scroll on.
      ad scroll down 0.7 --settle || true
      ad screenshot "$out/$slug-$size$suffix-2.png" --normalize-status-bar || miss "no photo under $heading at $size"
      return 0
    fi
    ad scroll down 0.7 --settle || true
  done
  miss "no $heading on $route at $size"
}

# One screen, a photo a page, until a scroll shows nothing new. The status bar is normalised, so its
# clock cannot make two looks at one page differ.
shoot() {
  local size=$1 route=$2 slug page file last=
  slug=$(echo "$route" | sed 's#^/*##; s#[^A-Za-z0-9]#-#g')
  slug=${slug:-root}
  local heading=
  if [[ $route == *@* ]]; then
    heading=${route#*@}
    route=${route%%@*}
  fi
  ad open "macropilot://${route#/}" || { miss "$route did not open at $size"; return 0; }
  ad wait stable 800 8000 || true
  [ -z "$heading" ] || { section "$size" "$route" "$heading"; return 0; }
  for page in $(seq 20); do
    file="$out/$slug-$size$suffix-$page.png"
    ad screenshot "$file" --normalize-status-bar || { miss "no photo of $route at $size"; return 0; }
    if [ -n "$last" ] && cmp -s "$file" "$last"; then
      rm "$file"
      return 0
    fi
    last=$file
    ad scroll down 0.7 --settle || true
  done
  # A long list is photographed by its heading: on #560 the 249-row catalog took 40 photos and 513 s.
  miss "$route at $size is longer than 20 pages; photograph a section by its heading: '$route@<heading>'"
}

for size in $sizes; do
  scale=1.0
  [ "$size" = text ] && scale=2.0
  adb shell settings put system font_scale "$scale"
  adb shell wm density reset
  adb shell cmd uimode night "$night" >/dev/null
  adb shell am force-stop "$app"
  ad open "$app" "$load" && ad wait text "Today" 30000 || { miss "the bundle did not load at $size"; continue; }
  tools_off
  for route in "$@"; do shoot "$size" "$route"; done
done

ls "$out"/*.png 2>/dev/null || true
[ "$sizes" = "$all" ] || echo "sizes.sh: only $sizes; not the whole check"
exit "$failed"
