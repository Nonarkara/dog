#!/bin/bash
# Decision tests for release-watch.sh, with fake Cloudflare, GitHub, disk and site.
# Every guard is then deleted from a copy of the script: its scenario must fail.
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd)
T=$(cd "$(mktemp -d)" && pwd -P)
trap 'rm -rf "$T"' EXIT
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t
V1=11111111-1111-1111-1111-111111111111
V2=22222222-2222-2222-2222-222222222222

mkdir "$T/bin"
fake() { { echo '#!/bin/bash'; cat; } >"$T/bin/$1"; chmod +x "$T/bin/$1"; }
fake diskutil <<'X'
printf '   Mount Point:   %s\n   Volume UUID:   %s\n' "$(cat "$W/mount")" "$(cat "$W/uuid")"
X
fake npm <<'X'
echo "npm $*" >>"$W/calls"
if [ "$1" = ci ]; then mkdir -p node_modules/wrangler/bin; : >node_modules/wrangler/bin/wrangler.js; fi
if [ "$2" = test:domain ]; then [ ! -e "$W/unplug" ] || echo GONE >"$W/uuid";  exit "$(cat "$W/tests")"; fi
X
fake node <<'X'
case "$*" in
-v) cat "$W/node" ;;
-e*) sed 's/.*"version_id":"\([^"]*\)".*/\1/' ;;
*status*) [ ! -e "$W/cfdown" ] && printf '{"versions":[{"version_id":"%s","percentage":100}]}\n' "$(cat "$W/stale" 2>/dev/null || cat "$W/version")" ;;
*rollback*) [ ! -e "$W/killjob" ] || { kill -9 $(ps -o ppid= -p $PPID); exit; }; echo "rollback $3" >>"$W/calls"; echo "$3" >"$W/version" ;;
esac
X
fake gh <<'X'
case "$1 $2" in
"run list") cat "$W/ci" ;;
"issue list") [ ! -e "$W/ghdown" ] ;;
"issue create") [ ! -e "$W/ghdown" ] || exit 1; echo "issue-create $4" >>"$W/calls"; echo https://github.com/x/y/issues/7 ;;
"issue view") cat "$W/issuestate" 2>/dev/null || echo OPEN ;;
"issue close") echo "issue-close $3" >>"$W/calls" ;;
esac
X
fake curl <<'X'
while [ $# -gt 0 ]; do case $1 in -o) out=$2; shift ;; http*) url=$1 ;; esac; shift; done
case "$(cat "$W/site")" in down) exit 7 ;; offline) exit 6 ;; esac
case $url in *apple*) exit 0 ;; esac
[ ! -e "$W/swap" ] || echo 33333333-3333-3333-3333-333333333333 >"$W/version"
[ "$(cat "$W/site")" = broken ] && { echo oops >"$out"; printf 500; exit 0; }
case $url in */api/health) echo '{"status":"ok"}' >"$out" ;; */) cp "$W/live/index.html" "$out" ;; *) cp "$W/live/${url#https://dog.nonarkara.org/}" "$out" ;; esac
printf 200
X
command -v lockf >/dev/null || fake lockf <<'X'
exec flock -w "$4" -E 75 "$5" "${@:6}"
X

world() { # a fresh repo, drive, live site and state
  W=$(mktemp -d "$T/w.XXXX"); export W
  R=$W/vol/dog
  mkdir -p "$W/vol" "$W/live/assets" "$W/live/dogs" "$W/state"
  git init -q --bare -b main "$W/origin.git"
  git init -q -b main "$R"
  mkdir -p "$R/scripts" "$R/worker"
  printf 'node_modules\ndist\n' >"$R/.gitignore"
  echo a >"$R/worker/index.ts"
  cat >"$R/scripts/deploy-verified.sh" <<'X'
echo "deploy $(git rev-parse HEAD)" >>"$W/calls"
[ -e "$W/nodeploy" ] && exit 1
mkdir -p dist/assets dist/dogs
echo "<div id=\"root\"></div>assets/index-$(git rev-parse --short HEAD).js" >dist/index.html
echo js >"dist/assets/index-$(git rev-parse --short HEAD).js"
echo RIFFxxxxWEBP >dist/dogs/expo-bow.webp
[ -e "$W/baddeploy" ] || { rm -rf "$W/live"; cp -R dist "$W/live"; }
echo 22222222-2222-2222-2222-222222222222 >"$W/version"
echo "Current Version ID: 22222222-2222-2222-2222-222222222222"
X
  git -C "$R" add -A; git -C "$R" commit -qm one
  git -C "$R" remote add origin "$W/origin.git"; git -C "$R" push -q origin main
  echo '<div id="root"></div>old' >"$W/live/index.html"; echo RIFFxxxxWEBP >"$W/live/dogs/expo-bow.webp"
  echo GOOD >"$W/uuid"; echo "$W/vol" >"$W/mount"; echo v24.1.0 >"$W/node"; echo 0 >"$W/tests"; echo $V1 >"$W/version"; echo ok >"$W/site"; : >"$W/calls"
  echo 'completed success' >"$W/ci"
  git -C "$R" rev-parse HEAD >"$W/state/released"; : >"$W/state/enabled"
}
commit() { # file: push a commit made elsewhere, so the Studio checkout is behind
  rm -rf "$W/laptop"; git clone -q "$W/origin.git" "$W/laptop"
  mkdir -p "$W/laptop/$(dirname "$1")"; echo "$RANDOM$RANDOM" >>"$W/laptop/$1"
  git -C "$W/laptop" add -A; git -C "$W/laptop" commit -qm "$1"; git -C "$W/laptop" push -q origin main
  NEW=$(git -C "$W/laptop" rev-parse HEAD)
}
job() {
  DOG_STATE=$W/state DOG_VOLUME=$W/vol DOG_UUID=GOOD DOG_REPO=$R DOG_NAP=0 \
    DOG_PATH="$T/bin:/usr/bin:/bin:/usr/sbin:/sbin" /bin/bash "$SCRIPT" "$@" >>"$W/log" 2>&1
}
called() { grep -c "^$1" "$W/calls"; }
aged() { find "$W/state/$1" -exec touch -t 202001010000 {} +; }
is() { [ "$1" = "$2" ] || { why="line ${BASH_LINENO[0]}: expected '$2', got '$1'"; return 1; }; }

t_release() {
  world; commit src/a; job release
  is "$(called deploy)" 1 && is "$(cat "$W/state/released")" "$NEW" && is "$(called rollback)" 0 || return
  job release; is "$(called deploy)" 1
}
t_enabled() {
  world; commit src/a; rm "$W/state/enabled"; job release; job release
  is "$(called deploy)" 0 && is "$(called 'npm run')" 1 || return
  : >"$W/state/enabled"; job release; is "$(called deploy)" 1
}
t_dirty() { world; commit src/a; echo x >"$R/stray"; job release; is "$(called deploy)" 0; }
t_volume() { world; commit src/a; echo OTHER >"$W/uuid"; job release; is "$(called deploy)" 0 && is "$(called npm)" 0; }
t_mount() { world; commit src/a; echo / >"$W/mount"; job release; is "$(called npm)" 0; }
t_realpath() { world; commit src/a; mv "$R" "$W/internal"; ln -s "$W/internal" "$R"; job release; is "$(called npm)" 0; }
t_volume2() { world; commit src/a; touch "$W/unplug"; job release; is "$(called 'npm run')" 1 && is "$(called deploy)" 0; }
t_node() { world; commit src/a; echo v22.23.5 >"$W/node"; job release; is "$(called npm)" 0; }
t_main() { world; commit src/a; git -C "$R" checkout -qb other; job release; is "$(called deploy)" 0; }
t_ff() { # history was rewritten: the released commit is no longer in main
  world; commit src/a; git -C "$R" commit -q --allow-empty -m gone
  git -C "$R" rev-parse HEAD >"$W/state/released"; git -C "$R" reset -q --hard HEAD~1
  job release; is "$(called deploy)" 0
}
t_checks() {
  local c; world; commit src/a
  for c in 'completed failure' 'completed cancelled' 'in_progress ' ''; do echo "$c" >"$W/ci"; job release; done
  is "$(called deploy)" 0 && is "$(called npm)" 0
}
t_tests() {
  world; commit src/a; echo 1 >"$W/tests"; job release; job release
  is "$(called deploy)" 0 && is "$(called 'npm run')" 1 && is "$(called issue-create)" 1 || return
  echo 0 >"$W/tests"; commit src/b; job release
  is "$(called deploy)" 1 && is "$(called issue-close)" 1
}
t_held() {
  local f; for f in worker/index.ts migrations/1.sql wrangler.toml; do
    world; commit $f; commit src/a; job release; job release
    is "$(called deploy)" 0 && is "$(called issue-create)" 1 || return
  done
  job approve "$NEW"; job release; is "$(called deploy)" 1 && is "$(called issue-close)" 1 || return
  # An approval covers what was approved, not later server changes.
  world; commit worker/index.ts; job release; job approve "$NEW"; commit worker/index.ts; job release
  is "$(called deploy)" 0
}
t_rollback() { # once, then stopped, even for a new good commit
  world; commit src/a; touch "$W/baddeploy" "$W/ghdown"; job release
  is "$(called rollback)" 1 && is "$(cat "$W/version")" $V1 && is "$(called issue-create)" 0 || return
  rm "$W/baddeploy" "$W/ghdown"; commit src/b; job release; job release
  is "$(called deploy)" 1 && is "$(called rollback)" 1 && is "$(called issue-create)" 1
}
t_bad() { # resuming never republishes the build that failed
  world; commit src/a; touch "$W/baddeploy"; job release; job resume; job release; job release
  is "$(called deploy)" 1 && is "$(called rollback)" 1 && is "$(called issue-close)" 1
}
t_killed() { # a restart in the middle of a rollback is reported, not repeated
  world; commit src/a; touch "$W/baddeploy" "$W/killjob"; job release; rm "$W/killjob"
  is "$(called issue-create)" 0 || return
  job release; job release
  is "$(called issue-create)" 1 && is "$(called deploy)" 1 && is "$(called rollback)" 0
}
t_foreign() { # someone else published while this job could not reach the site
  world; commit src/a; echo down >"$W/site"; job release
  echo 33333333-3333-3333-3333-333333333333 >"$W/version"; echo '<div id="root"></div>fix' >"$W/live/index.html"
  echo ok >"$W/site"; job release; job release
  is "$(called rollback)" 0 && is "$(called issue-create)" 1 && is "$(called deploy)" 1
}
t_reread() { # someone else publishes a fix during the live check
  world; commit src/a; touch "$W/baddeploy" "$W/swap"; job release
  is "$(called rollback)" 0 && is "$(called issue-create)" 1
}
holding() { # lock file, seconds
  if [ -x /usr/bin/lockf ]; then lockf -s -k "$W/state/$1" sleep "$2" & else flock "$W/state/$1" sleep "$2" & fi
  sleep 0.5
}
t_resumewait() { # resume waits for a running tick
  world; echo "x $V1" >"$W/state/pending"; holding release.lock 3; job resume & local p=$!; sleep 1
  [ -e "$W/state/pending" ] || { why="did not wait"; return 1; }
  wait $p; [ ! -e "$W/state/pending" ]
}
t_resumepublish() { # and refuses while a publisher is alive
  world; echo "x $V1" >"$W/state/pending"; holding publish.lock 3; job resume
  [ -e "$W/state/pending" ] || { why="gave up a live publish"; return 1; }
}
t_stale() { # Cloudflare still names the old version after a publish
  world; commit src/a; touch "$W/baddeploy"; echo $V1 >"$W/stale"; job release
  if [ -e "$W/state/attempts" ]; then aged attempts; job release; fi
  is "$(called deploy)" 1 && is "$(called rollback)" 0 || return
  rm "$W/stale"; job release; is "$(called deploy)" 1 && is "$(called "rollback $V1")" 1
}
t_orphan() { # a publisher that outlived its job
  world; commit src/a; mkdir -p "$R/node_modules/wrangler/bin"; : >"$R/node_modules/wrangler/bin/wrangler.js"
  echo "$NEW $V1" >"$W/state/pending"
  if [ -x /usr/bin/lockf ]; then lockf -s -k "$W/state/publish.lock" sleep 9 & else flock "$W/state/publish.lock" sleep 9 & fi
  local p=$!; sleep 0.5; job release; kill $p; wait $p 2>/dev/null
  [ -e "$W/state/pending" ] || { why="settled while the publisher was alive"; return 1; }
}
t_network() { # silence is not evidence against the build
  world; commit src/a; echo down >"$W/site"; job release; job release
  is "$(called deploy)" 1 && is "$(called rollback)" 0 || return
  echo ok >"$W/site"; job release
  is "$(called deploy)" 1 && is "$(cat "$W/state/released")" "$NEW" || return
  world; commit src/a; touch "$W/cfdown"; job release
  is "$(called deploy)" 0
}
t_crash() { # killed mid-publish: settle by what Cloudflare says
  world; commit src/a; git -C "$R" pull -q origin main; mkdir -p "$R/node_modules/wrangler/bin"; : >"$R/node_modules/wrangler/bin/wrangler.js"
  echo "$NEW $V1" >"$W/state/pending"; job release
  is "$(called rollback)" 0 && is "$(called deploy)" 0 && [ ! -e "$W/state/pending" ] || return
  (cd "$R" && bash scripts/deploy-verified.sh); echo "$NEW $V1" >"$W/state/pending"; job release
  is "$(cat "$W/state/released")" "$NEW" && is "$(called rollback)" 0
}
t_retry() { # a publish that never reached Cloudflare backs off
  world; commit src/a; touch "$W/nodeploy"; job release; job release
  is "$(called deploy)" 1 && is "$(called rollback)" 0 || return
  aged attempts; job release; aged attempts; job release
  is "$(called deploy)" 3 && is "$(called issue-create)" 1
}
t_lock() {
  world; commit src/a
  if [ -x /usr/bin/lockf ]; then lockf -s -k "$W/state/release.lock" sleep 3 & else flock "$W/state/release.lock" sleep 3 & fi
  local p=$!; sleep 0.5; job release; local n; n=$(called deploy); kill $p; wait $p 2>/dev/null
  is "$n" 0
}
t_watch() {
  world; job watch; is "$(called issue)" 0 || return
  echo offline >"$W/site"; job watch; is "$(called issue)" 0 || return
  echo broken >"$W/site"; job watch; job watch; is "$(called issue-create)" 1 || return
  echo UNMOUNTED >"$W/uuid"; echo ok >"$W/site"; job watch; job watch
  is "$(called issue-close)" 1 && [ ! -e "$W/state/outage" ] || return
  echo '<html>' >"$W/live/dogs/expo-bow.webp"; job watch; is "$(called issue-create)" 2 || return
  # Killed after recording the outage, before queuing its issue.
  world; echo x >"$W/state/outage"; echo broken >"$W/site"; job watch; is "$(called issue-create)" 1
}

# Independent worlds, so run side by side: every scenario, then every guard removed.
run() { # name script expected
  SCRIPT=$2; why=; "t_$1"; local rc=$?
  if [ "$3" = pass ]; then
    [ $rc = 0 ] && echo "ok   $1" || { echo "FAIL $1 $why"; sed 's/^/     /' "$W/log" | tail -8; }
  else
    [ $rc != 0 ] && echo "ok   without guard:$1 the test fails ($why)" || echo "FAIL guard:$1 can be removed unnoticed"
  fi
}
good=$here/release-watch.sh
guards="stopped volume uuid mount realpath volume2 node main ff dirty bad checks held tests enabled lock orphan stale foreign reread resumewait resumepublish"
for t in release enabled dirty volume mount realpath volume2 node main ff killed foreign reread resumewait resumepublish stale orphan checks tests held rollback bad network crash retry lock watch; do
  run $t "$good" pass >"$T/out-a-$t" 2>&1 &
done
wait
for g in $guards; do
  grep -q "# guard:$g\$" "$good" || { echo "FAIL no line is tagged guard:$g" >"$T/out-b-$g"; continue; }
  sed "/# guard:$g\$/d" "$good" >"$T/no-$g.sh"
  t=$g; case $g in stopped) t=rollback ;; uuid) t=volume ;; esac
  { run $t "$T/no-$g.sh" fail | sed "s/guard:$t /guard:$g /"; } >"$T/out-b-$g" 2>&1 &
done
wait
cat "$T"/out-*
! grep -q '^FAIL' "$T"/out-*
