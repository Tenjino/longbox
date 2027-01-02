#!/bin/bash
# Puts the app in the site folder: the released version as the normal app, and a newer one (if there is one) in its own folder, waiting to be tried.
# The number of the released version is kept next to the accounts, where only the administrator can change it.
# usage: bash scripts/versions.sh <site folder>
set -e
OUT=$1; APP="index.html sw.js manifest.webmanifest css js fonts icons vendor"; num() { grep -o 'longbox-v[0-9]*' | head -1 | tr -dc 0-9; }
NEW=$(num < sw.js)
WANT=$(curl -sS --retry 3 --max-time 20 "https://evfezroatqlhzlvbvbom.supabase.co/rest/v1/release?select=v&id=eq.1" -H "apikey: sb_publishable_y3KsgQjoeCrcq15H7YXFgA_8SNvUtCg" | grep -o '"v":[0-9]*' | tr -dc 0-9 || true)
# No answer: keep what is online now
[ -n "$WANT" ] || WANT=$(curl -sS --retry 3 --max-time 20 "https://tenjino.github.io/longbox/sw.js" | num || true)
[ -n "$WANT" ] || { echo "The released version is unknown, so nothing is published"; exit 1; }
mkdir -p "$OUT"
if [ "$NEW" -le "$WANT" ]; then cp -r $APP "$OUT"/; LIVE=$NEW; TEST=0
else
  C=""; for d in 0 200 2000; do
    [ $d = 0 ] || git fetch -q --deepen=$d origin main 2>/dev/null || true
    for c in $(git log --format=%H -- sw.js); do n=$(git show $c:sw.js 2>/dev/null | num || true); if [ -n "$n" ] && [ "$n" -le "$WANT" ]; then C=$c; LIVE=$n; break; fi; done; [ -n "$C" ] && break; done
  [ -n "$C" ] || { echo "Version $WANT was not found"; exit 1; }
  # The newest small fixes of that same version, so take the last moment before the next version came
  N=$(git log --reverse --format=%H $C..HEAD -- sw.js | head -1); [ -n "$N" ] && C=$(git rev-parse $N^)
  git archive $C $APP | tar -x -C "$OUT"; TEST=$NEW; mkdir -p "$OUT/v$NEW"; cp -r sw.js css js fonts "$OUT/v$NEW"/
fi
# The website for new people is the same for every version
mkdir -p "$OUT/get"; cp -r get/. "$OUT/get"/
echo "{\"live\":$LIVE,\"test\":$TEST}" > "$OUT/versions.json"; echo "Everybody gets version $LIVE. Waiting to be tried: $TEST"
