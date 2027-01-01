#!/usr/bin/env bash
set -euo pipefail
# "rooms" runs only the long room tests and "rest" everything else, so two CI jobs can share them. No argument runs all.
part=${1:-all}
preview_port=${DOG_SMOKE_PREVIEW_PORT:-4190}
dev_port=${DOG_SMOKE_DEV_PORT:-3199}
preview="http://127.0.0.1:$preview_port"
dev="http://127.0.0.1:$dev_port"
log=$(mktemp -d)
preview_pid=
dev_pid=
cleanup() {
  if [[ -n "$preview_pid" ]]; then kill "$preview_pid" 2>/dev/null || true; fi
  if [[ -n "$dev_pid" ]]; then kill "$dev_pid" 2>/dev/null || true; fi
  if [[ "$1" != 0 ]]; then cat "$log/preview" "$log/dev"; fi
  rm -f "$log/preview" "$log/dev"
  rmdir "$log"
}
trap 'cleanup "$?"' EXIT
NO_COLOR=1 FORCE_COLOR=0 node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port "$preview_port" --strictPort >"$log/preview" 2>&1 &
preview_pid=$!
NO_COLOR=1 FORCE_COLOR=0 node node_modules/vite/bin/vite.js --host 127.0.0.1 --port "$dev_port" --strictPort >"$log/dev" 2>&1 &
dev_pid=$!
ready=0
for attempt in {1..80}; do
  kill -0 "$preview_pid" "$dev_pid"
  # Check this process reported its listener before probing the address.
  if [[ $(cat "$log/preview") == *"Local:"* && $(cat "$log/dev") == *"Local:"* ]] &&
     curl -fsS "$preview/" >/dev/null 2>&1 && curl -fsS "$dev/" >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep .25
done
[[ "$ready" == 1 ]]
if [[ "$part" != rest ]]; then
  DOG_URL="$preview/?mode=play" node scripts/test-living-home.cjs
  DOG_URL="$preview/?mode=play" node scripts/test-park-hours.cjs
  DOG_URL="$preview/?mode=play" node scripts/test-dog-diary.cjs
fi
if [[ "$part" == rooms ]]; then exit 0; fi
DOG_URL="$preview/?mode=play" node scripts/test-workspace-ready.cjs
DOG_URL="$preview/?mode=play" node scripts/test-motion-recovery.cjs
DOG_URL="$preview" node scripts/test-palette-motion.cjs
DOG_URL="$preview" node scripts/test-movement-continuity.cjs
DOG_URL="$preview" node scripts/test-smooth-motion.cjs
DOG_URL="$preview" node scripts/test-trick-resume.cjs
DOG_URL="$preview" node scripts/test-return-recap.cjs
DOG_URL="$preview" node scripts/test-simple-park-outing.cjs
DOG_URL="$preview/?mode=play" DOG_PARK_SMOKE=1 node scripts/test-illustrated-park.cjs
DOG_URL="$preview/?mode=play" node scripts/test-park-rail.cjs
DOG_URL="$preview" node scripts/test-park-steering.cjs
DOG_URL="$preview/?mode=play" node scripts/test-bedtime-rooms.cjs
DOG_URL="$preview" node scripts/test-home-launch.cjs
DOG_URL="$preview" node scripts/test-owned-offline.cjs
if [[ "${CI:-}" == "true" ]]; then
  DOG_URL="$preview" DOG_WEBKIT=1 node scripts/test-owned-offline.cjs
fi
DOG_URL="$preview" node scripts/test-coach-header.cjs
DOG_URL="$preview/?mode=play" node scripts/test-one-advice.cjs
DOG_URL="$preview" node scripts/test-care-panel-layout.cjs
DOG_URL="$preview" node scripts/test-care-cue.cjs
DOG_URL="$preview/?mode=play" node scripts/test-capture-reward.cjs
DOG_URL="$preview/?mode=play" node scripts/test-first-play-tips.cjs
DOG_URL="$preview/?mode=play" node scripts/test-photo-no-camera.cjs
DOG_URL="$preview/?mode=play" node scripts/test-photo-share.cjs
DOG_URL="$preview/?mode=play" node scripts/test-local-model.cjs
DOG_URL="$preview/?mode=play" node scripts/test-record-provenance.cjs
DOG_URL="$preview/?mode=play" node scripts/test-park-art-retry.cjs
DOG_URL="$preview/?mode=play" node scripts/test-park-consent-signedout.cjs
DOG_URL="$preview/?mode=play" node scripts/test-load-failure.cjs
DOG_URL="$preview" node scripts/test-rhythm-private.cjs
DOG_URL="$preview/?mode=play" node scripts/test-noticed.cjs
DOG_URL="$preview/?mode=play" node scripts/test-follow-hours.cjs
DOG_URL="$preview/?mode=play" node scripts/test-checkin.cjs
DOG_URL="$preview/?mode=play" node scripts/test-walk-together.cjs
DOG_URL="$preview" node scripts/test-sideways-home.cjs
DOG_URL="$dev" node scripts/test-cloud-reliability.cjs
