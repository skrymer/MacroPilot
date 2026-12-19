#!/usr/bin/env bash
# Prepares the user's iPhone test of an epic (verify, *When a PRD's last issue has merged*, step 6), and
# prints its Step 0. At epic 7's handoff the phone loaded another project's Metro on 8081, the checkout
# named to serve was 489 commits behind, Metro had been stopped, and a build was asked for on a guess
# (LEDGER, epic 7).
#   iphone-handoff.sh <checkout that serves main>
set -uo pipefail

dir="${1:?the checkout that serves main}"
timeout 10 git -C "$dir" fetch -q origin main 2>/dev/null
behind=$(git -C "$dir" rev-list --count HEAD..origin/main) || exit 1
if [ "$behind" -gt 0 ]; then
  commits=$([ "$behind" -eq 1 ] && echo commit || echo commits)
  echo "$dir is $behind $commits behind origin/main: serve main from a checkout at origin/main (git merge --ff-only origin/main, or a worktree at it)." >&2
  exit 1
fi

# The native code against the last iOS build's, by Expo's fingerprint: a build is asked for only when
# they differ (the user's EAS builds are counted).
record="$dir/.claude/skills/verify/ios-build.json"
fingerprint="${HANDOFF_FINGERPRINT:-npx fingerprint fingerprint:generate --platform ios}"
now=$(cd "$dir" && eval "$fingerprint" 2>/dev/null | node -e 'let s="";process.stdin.on("data",(d)=>(s+=d)).on("end",()=>console.log(JSON.parse(s).hash))')
built=$(node -e 'try{const r=require(process.argv[1]);console.log(r.hash+" "+r.built)}catch{}' "$record")
if [ "${built%% *}" != "$now" ]; then
  echo "Step 0: the native code is not the iOS build's of ${built#* }, so start with a new build: eas build --profile development --platform ios. Once installed, record it: echo '{ \"hash\": \"$now\", \"built\": \"<date>\" }' > .claude/skills/verify/ios-build.json, committed."
fi

# Metro serves this checkout on its own port, and stays up through the test: 8081 may be another
# project's.
port="${METRO_PORT:-8082}"
if ! curl -s -m 3 "http://localhost:$port/status" | grep -q 'packager-status:running'; then
  echo "No Metro answers on $port. Start it from $dir, in the background, and run this again: METRO_PORT=$port .claude/skills/debug/scripts/metro.sh <log>" >&2
  exit 1
fi

ip=$(hostname -I 2>/dev/null | awk '{print $1}')
[ -n "$ip" ] || ip='<the address of this machine>'
owner=$(ps -eo pid,args | grep -E 'expo start|metro' | grep -E -- '--port[ =]?8081|:8081' | grep -v grep | head -1)
echo "Step 0: in the development build, enter http://$ip:$port as the URL, never 8081${owner:+ (8081 is another Metro: $owner)}."
