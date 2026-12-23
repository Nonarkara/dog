#!/bin/bash
# The Studio Mac's release and watch job. Owner's guide: docs/studio-release.md
#   release   one release tick (launchd, every 60 s)
#   watch     one live-site check (launchd, every 5 min; needs no external drive)
#   status | enable | disable | resume | approve SHA | released SHA
# launchd runs an installed copy on the internal disk, so a push never rewrites the
# guards while they run. Rerun install.sh to update it.
# Lines tagged "guard:" are each proved by removal in test-release-watch.sh.
set -uo pipefail
exec </dev/null
umask 077

S=${DOG_STATE:-$HOME/Library/Application Support/dog-release}
VOL=${DOG_VOLUME:-/Volumes/Data}
UUID=${DOG_UUID:-3D80CD78-882C-4C70-B11C-C090D2C2160F}
REPO=${DOG_REPO:-/Volumes/Data/Projects/dog}
SITE=https://dog.nonarkara.org
ART=dogs/expo-bow.webp
GH_REPO=Nonarkara/dog
WR=node_modules/wrangler/bin/wrangler.js
export PATH="${DOG_PATH:-$S/node/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin}"
export GH_REPO GIT_TERMINAL_PROMPT=0 GH_PROMPT_DISABLED=1 WRANGLER_SEND_METRICS=false

get() { cat "$S/$1" 2>/dev/null; }
put() { printf '%s\n' "$2" >"$S/.$1.new" && mv "$S/.$1.new" "$S/$1"; }
say() { printf '%s %s\n' "$(date -u '+%Y-%m-%d %H:%M:%SZ')" "$*"; }
older() { [ -n "$(find "$S/$1" -mmin "+$2" 2>/dev/null)" ]; }
nap() { sleep "${DOG_NAP:-$1}"; }

# limit SECONDS CMD...: exit 124 on timeout, and take the children too. An orphaned
# wrangler could publish after this job had decided that nothing was published.
limit() {
  perl -e '
    my $t = shift; my $p = fork; die "fork: $!" unless defined $p;
    if (!$p) { setpgrp; exec @ARGV or exit 127 }
    my $end = sub { my $c = shift; kill "TERM", -$p; sleep 3; kill "KILL", -$p; waitpid $p, 0; exit $c };
    $SIG{ALRM} = sub { $end->(124) }; $SIG{TERM} = $SIG{INT} = $SIG{HUP} = sub { $end->(143) };
    alarm $t; waitpid $p, 0; exit($? & 127 ? 128 + ($? & 127) : $? >> 8);' "$@"
}

# ---- GitHub issues: queued on disk, so a network failure only delays them.
queue_issue() { # key title body
  [ -e "$S/issue-$1.num" ] || put "issue-$1.todo" "$2"$'\n'"$3"
}
flush_issue() { # key
  local todo="$S/issue-$1.todo" title num
  [ -e "$todo" ] || return 0
  title=$(head -1 "$todo")
  # Look first: an earlier create may have worked although its answer was lost.
  num=$(limit 60 gh issue list --state open --limit 100 --json number,title \
    --jq '.[] | "\(.number)\t\(.title)"' 2>/dev/null) || return 0
  num=$(printf '%s\n' "$num" | awk -F'\t' -v t="$title" '$2 == t {print $1; exit}')
  if [ -z "$num" ]; then
    num=$(limit 60 gh issue create --title "$title" --body "$(tail -n +2 "$todo")" 2>/dev/null) || return 0
    num=${num##*/}
  fi
  case $num in '' | *[!0-9]*) return 0 ;; esac
  put "issue-$1.num" "$num" && rm -f "$todo" && say "opened issue $num: $title"
}
close_issue() { # key comment
  local num
  rm -f "$S/issue-$1.todo"
  num=$(get "issue-$1.num") || return 0
  limit 60 gh issue close "$num" --comment "$2" >/dev/null 2>&1 || return 1
  rm -f "$S/issue-$1.num"
  say "closed issue $num"
}

# hold MINUTES REASON: nothing is published this tick. The same reason lasting longer
# than MINUTES opens one issue; "-" never does.
hold() {
  if [ "$(get hold)" != "$2" ]; then
    put hold "$2"; say "waiting: $2"
    # An issue the owner closed by hand must not silence a new reason.
    [ ! -e "$S/issue-hold.num" ] || [ "$(limit 60 gh issue view "$(get issue-hold.num)" --json state --jq .state 2>/dev/null)" != CLOSED ] || rm -f "$S/issue-hold.num"
  fi
  if [ "$1" = 0 ] || { [ "$1" != - ] && older hold "$1"; }; then
    queue_issue hold "Studio release is waiting" "$2

No new release will be published until this clears. For the current reason, run on the Studio:
\`~/Library/Application\\ Support/dog-release/release-watch.sh status\`
This issue closes itself when releases continue."
  fi
  flush_issue hold
  exit 0
}
clear_hold() { rm -f "$S/hold"; close_issue hold "Releases are continuing."; }

# The build did not reach Cloudflare. Try later, 15 minutes longer each time.
retry_later() { # sha reason
  local n
  n=$(get attempts | awk -v s="$1" '$1 == s {print $2}')
  n=$((${n:-0} + 1))
  put attempts "$1 $n"
  if [ "$n" -ge 3 ]; then hold 0 "$2 ($1)"; else hold - "$2 ($1)"; fi
}

current_version() { # the one Cloudflare version with all the traffic
  limit 120 node "$WR" deployments status --json 2>/dev/null | node -e '
    let s = ""; process.stdin.on("data", d => s += d).on("end", () => {
      const v = JSON.parse(s).versions;
      if (v.length !== 1 || !/^[0-9a-f-]{36}$/.test(v[0].version_id)) process.exit(1);
      console.log(v[0].version_id);
    })' 2>/dev/null
}

page() { # path file: 0 fetched, 1 wrong HTTP answer, 2 no answer
  local code
  code=$(curl -sS --max-time 30 -o "$2" -w '%{http_code}' "$SITE/$1" 2>/dev/null) || return 2
  [ "$code" = 200 ]
}
same() { page "$1" "$S/fetched" || return; cmp -s "$S/fetched" "dist/$2"; }
healthy() { page api/health "$S/fetched-$1" || return; grep -q '"status":"ok"' "$S/fetched-$1"; }

# 0 the site serves dist/, 1 it answers with something else, 2 cannot tell.
# No answer at all is a network fault, never evidence against the build.
serves_build() {
  local i rc entry silent=
  entry=$(grep -oE 'assets/index-[A-Za-z0-9_-]+\.js' dist/index.html | head -1)
  [ -n "$entry" ] || return 2
  for i in 1 2 3 4 5 6 7 8; do
    [ "$i" = 1 ] || nap 15
    same '' index.html && same "$entry" "$entry" && same "$ART" "$ART" && healthy release
    rc=$?
    [ "$rc" = 0 ] && return 0
    [ "$rc" = 2 ] && silent=1
  done
  [ -z "$silent" ] || return 2
  return 1
}

# The version our own publish created, from Wrangler's output. Empty if it never said.
our_version() { sed -n 's/.*Current Version ID: *\([0-9a-f-]\{36\}\).*/\1/p' "$S/deploy.log" 2>/dev/null | tail -1; }

rollback_issue() { # sha prev outcome
  # The issue comes first: killed in between, settle simply runs again.
  rm -f "$S/issue-release.num"
  queue_issue release "Studio release of ${1:0:7} failed its live check" "The live site did not serve the expected build of $1.

$3 (previous Cloudflare version: $2)

Releases from the Studio are stopped. After fixing the cause, run on the Studio:
\`~/Library/Application\\ Support/dog-release/release-watch.sh resume\`
$1 will not be published again; push a new commit." &&
    put stopped "The live check failed for $1. $3"
}

# A publish was started and its outcome is not recorded yet. Also runs first after a
# crash or restart, so an interrupted release is always settled before a new one.
settle() {
  local sha= prev= now ours i
  read -r sha prev 2>/dev/null <"$S/pending"
  [[ "$sha" =~ ^[0-9a-f]{40}$ && "$prev" =~ ^[0-9a-f-]{36}$ ]] || hold 0 "the record of the last publish is damaged; check the live site, then run: release-watch.sh resume"
  # A publisher that outlived a killed job still holds this lock.
  lockf -s -k -t 0 "$S/publish.lock" true || hold 40 "an interrupted publish of $sha is still running" # guard:orphan
  if [ ! -f "$WR" ]; then limit 900 nice -n 10 npm ci || hold 120 "npm is not answering"; fi
  ours=$(our_version)
  for i in 1 2 3; do # one stale answer must not count as "nothing was published"
    [ "$i" = 1 ] || nap 20
    now=$(current_version) || hold 60 "Cloudflare is not answering or the Studio is signed out of it; $sha is unconfirmed"
    [ "$now" = "$prev" ] || break
  done
  if [ "$now" = "$prev" ]; then
    [ -z "$ours" ] || hold 10 "$sha was published as $ours, but Cloudflare reports $prev. If someone rolled back by hand, run: release-watch.sh resume" # guard:stale
    rm -f "$S/pending"
    retry_later "$sha" "the publish step did not reach Cloudflare"
  fi
  serves_build
  case $? in
  0)
    put released "$sha" || exit 1
    rm -f "$S/pending" "$S/attempts" "$S/approved"
    clear_hold
    say "released $sha as version $now"
    ;;
  2) hold 60 "cannot reach the live site to confirm $sha" ;;
  *)
    # Asked again: someone may have published a fix during the live check.
    now=$(current_version) || hold 60 "Cloudflare is not answering; $sha is unconfirmed" # guard:reread
    [ "$now" = "$ours" ] || hold 0 "the live site is not serving $sha, and version $now was not published by this job, so it was not rolled back. Check the live site, then run: release-watch.sh resume" # guard:foreign
    # Recorded before acting: a crash here can neither roll back twice nor go unreported.
    put bad "$sha" && rollback_issue "$sha" "$prev" "The rollback was started but NOT confirmed. Check the live site now." || exit 1
    rm -f "$S/pending"
    say "live check failed for $sha; rolling back $now to $prev"
    limit 300 node "$WR" rollback "$prev" --yes --message "Studio: live check failed for $sha"
    if [ "$(current_version)" = "$prev" ]; then rollback_issue "$sha" "$prev" "The previous version is live again."; fi
    say "$(get stopped)"
    flush_issue release
    ;;
  esac
}

volume_ok() {
  local info
  info=$(diskutil info "$VOL" 2>/dev/null) || return 1
  [ "$(printf '%s\n' "$info" | awk -F': *' '/^ *Volume UUID:/ {print $2}')" = "$UUID" ] || return 1 # guard:uuid
  [ "$(printf '%s\n' "$info" | awk -F': *' '/^ *Mount Point:/ {print $2}')" = "$VOL" ] || return 1 # guard:mount
  [ "$(cd "$REPO" 2>/dev/null && pwd -P)" = "$REPO" ] || return 1 # guard:realpath
}
clean() { local out; out=$(git status --porcelain) && [ -z "$out" ]; }

release() {
  local target released base approved held ci rc prev n
  if [ -e "$S/stopped" ]; then flush_issue release; exit 0; fi # guard:stopped
  volume_ok || hold 10 "the Data drive is not mounted, is not the expected drive, or this job may not read it" # guard:volume
  cd "$REPO" || exit 1
  case $(node -v 2>/dev/null) in v24.*) ;; *) hold 10 "Node 24 for this job is missing" ;; esac # guard:node
  if [ -e "$S/pending" ]; then settle; exit 0; fi

  clean || hold 10 "the Studio checkout has uncommitted changes" # guard:dirty
  [ "$(git symbolic-ref --short HEAD 2>/dev/null)" = main ] || hold 10 "the Studio checkout is not on main" # guard:main
  limit 120 git fetch --quiet origin '+refs/heads/main:refs/remotes/origin/main' 2>/dev/null ||
    hold 120 "GitHub is not answering"
  target=$(git rev-parse --verify refs/remotes/origin/main) || exit 1
  released=$(get released) || hold 10 "no released commit is recorded; run: release-watch.sh released SHA"
  if [ "$target" = "$released" ]; then clear_hold; exit 0; fi
  if [ "$target" = "$(get bad)" ]; then flush_issue hold; exit 0; fi # guard:bad
  git merge-base --is-ancestor "$released" "$target" || hold 10 "main no longer contains the released commit $released" # guard:ff
  git merge-base --is-ancestor HEAD "$target" || hold 10 "the Studio checkout has commits that are not on main"

  # Same query as deploy-verified.sh, which checks again just before publishing.
  ci=$(limit 60 gh run list --workflow checks.yml --branch main --commit "$target" --limit 1 \
    --json status,conclusion --jq '.[] | "\(.status) \(.conclusion)"' 2>/dev/null) ||
    hold 120 "GitHub is not answering or the Studio is signed out of it"
  [ "$ci" = "completed success" ] || hold - "checks for $target: ${ci:-not started}" # guard:checks

  base=$released
  approved=$(get approved) && git merge-base --is-ancestor "$released" "$approved" 2>/dev/null &&
    git merge-base --is-ancestor "$approved" "$target" && base=$approved
  held=$(git diff --name-only "$base" "$target" -- worker migrations ':(glob)wrangler.*') || exit 1
  [ -z "$held" ] || hold 0 "$target changes server files and needs the owner: $(echo $held). Database migrations are never run by this job. When ready, run: release-watch.sh approve $target" # guard:held

  if [ ! -e "$S/enabled" ] && [ "$(get tested)" = "$target" ]; then exit 0; fi
  n=$(get attempts | awk -v s="$target" '$1 == s {print $2}')
  if [ -n "$n" ] && ! older attempts $((n * 15)); then exit 0; fi

  say "preparing $target"
  git merge --quiet --ff-only "$target" || hold 10 "the Studio checkout could not fast-forward"
  limit 900 nice -n 10 npm ci || retry_later "$target" "npm ci did not finish"
  limit 600 nice -n 10 npm run test:domain
  rc=$?
  case $rc in 124 | 127 | 1[3-9][0-9]) retry_later "$target" "the domain tests were cut short" ;; esac
  if [ "$rc" != 0 ]; then put bad "$target"; hold 0 "the domain tests failed on the Studio for $target"; fi # guard:tests
  put tested "$target"
  [ -e "$S/enabled" ] || hold - "$target passed; publishing from the Studio is off" # guard:enabled

  prev=$(current_version) || hold 60 "Cloudflare is not answering or the Studio is signed out of it"
  volume_ok || hold 10 "the Data drive went away during the release" # guard:volume2
  rm -f "$S/deploy.log"
  put pending "$target $prev" || exit 1
  say "publishing $target over $prev"
  # Its exit code is only logged: what Cloudflare and the live site say decides.
  # The lock belongs to the publisher itself, so it outlives this script if that is killed.
  limit 1800 nice -n 10 lockf -s -k -t 0 "$S/publish.lock" bash scripts/deploy-verified.sh >"$S/deploy.log" 2>&1
  rc=$?
  cat "$S/deploy.log"
  say "deploy-verified.sh exited $rc"
  settle
}

watch() {
  local i rc why
  for i in 1 2 3; do
    [ "$i" = 1 ] || nap 20
    why=page
    page '' "$S/fetched-watch" && grep -q '<div id="root">' "$S/fetched-watch" &&
      { why=/api/health; healthy watch; } &&
      { why=/$ART; page "$ART" "$S/fetched-watch"; } && head -c 12 "$S/fetched-watch" | grep -aq WEBP
    rc=$?
    [ "$rc" != 0 ] || break
  done
  if [ "$rc" = 0 ]; then
    [ -e "$S/outage" ] || return 0
    [ -e "$S/recovered" ] || { say "live site recovered"; put recovered "$(date -u '+%Y-%m-%d %H:%M UTC')"; }
    close_issue outage "The live site answered normally again at $(get recovered)." && rm -f "$S/outage" "$S/recovered"
    return 0
  fi
  if [ "$rc" = 2 ] && ! curl -sS --max-time 20 -o /dev/null https://www.apple.com/library/test/success.html 2>/dev/null; then
    say "the Studio is offline; the live site was not checked"
    return 0
  fi
  rm -f "$S/recovered"
  if [ ! -e "$S/outage" ]; then
    put outage "$(date -u '+%Y-%m-%d %H:%M UTC')"
    say "live site check failed: $why"
  fi
  # Every time, not only the first: a crash after "put outage" must not lose the issue.
  [ -e "$S/issue-outage.todo" ] ||
    queue_issue outage "Live site check failing since $(get outage)" "The Studio could not get a correct answer for $why on $SITE, three times in a row. This issue closes itself on recovery."
  flush_issue outage
}

need_sha() {
  git -C "$REPO" rev-parse --verify --quiet "${1:-none}^{commit}" || { echo "Not a commit in $REPO: ${1:-}" >&2; exit 1; }
}

main() {
  local cmd=${1:-status} f sha
  mkdir -p "$S" || exit 1
  case $cmd in
  release | watch)
    # The kernel drops this lock when the process dies, so it is never stale.
    [ "${DOG_LOCKED:-}" = "$cmd" ] || DOG_LOCKED=$cmd exec lockf -s -k -t 0 "$S/$cmd.lock" /bin/bash "$0" "$cmd" # guard:lock
    "$cmd"
    ;;
  status)
    [ -e "$S/enabled" ] && echo "publishing: on" || echo "publishing: off"
    for f in released tested approved pending attempts bad hold stopped outage issue-release.num issue-hold.num issue-outage.num; do
      [ -e "$S/$f" ] && echo "$f: $(get "$f")"
    done
    ;;
  enable)
    cd "$REPO" || exit 1
    [ -e "$S/released" ] || { echo "Record the live commit first: released SHA" >&2; exit 1; }
    limit 60 gh auth status >/dev/null 2>&1 || { echo "GitHub is signed out. Run: gh auth login" >&2; exit 1; }
    current_version >/dev/null || { echo "Cloudflare is signed out. Run wrangler login (docs/studio-release.md)." >&2; exit 1; }
    put enabled "$(date -u)" && echo "publishing: on"
    ;;
  disable) rm -f "$S/enabled"; echo "publishing: off" ;;
  resume)
    # Waits for a running tick, so it never pulls a publish out from under it.
    if [ "${DOG_LOCKED:-}" != resume ]; then DOG_LOCKED=resume lockf -s -k -t 300 "$S/release.lock" /bin/bash "$0" resume || { echo "Not resumed. If a release is still running, try again in a few minutes." >&2; exit 1; }; exit 0; fi # guard:resumewait
    lockf -s -k -t 0 "$S/publish.lock" true || { echo "A publish is still running." >&2; exit 1; } # guard:resumepublish
    close_issue release "Releases were resumed by hand." || { echo "GitHub did not answer, still stopped. Try again." >&2; exit 1; }
    # An unsettled publish is given up, never repeated.
    if [ -e "$S/pending" ]; then put bad "$(cut -d' ' -f1 "$S/pending")"; rm -f "$S/pending"; fi
    rm -f "$S/stopped"; echo "releases resumed"
    ;;
  approve | released)
    sha=$(need_sha "${2:-}") || exit 1
    [ "$cmd" = approve ] && cmd=approved
    put "$cmd" "$sha" && echo "$cmd: $sha"
    ;;
  *) sed -n '2,5p' "$0"; exit 2 ;;
  esac
}
main "$@"
exit
