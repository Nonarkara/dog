#!/bin/bash
# Run on the Studio, from its dog checkout. Installs or updates the release and watch
# jobs. Publishing stays off until `release-watch.sh enable`. Safe to rerun.
set -euo pipefail
cd "$(dirname "$0")"
S="$HOME/Library/Application Support/dog-release"
NODE=node-v24.24.0-darwin-arm64
SUM=a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14
[ "$HOME" = /Users/non ] || { echo "This installs on the Studio (user non) only." >&2; exit 1; }
mkdir -p "$S" "$HOME/Library/LaunchAgents" "$HOME/Library/Logs"

# Node 24 for this job alone: a private folder, on no other program's PATH.
if [ "$("$S/node/bin/node" -v 2>/dev/null)" != v24.24.0 ]; then
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  curl -fsSL --retry 3 -o "$tmp/node.tgz" "https://nodejs.org/dist/v24.24.0/$NODE.tar.gz"
  echo "$SUM  $tmp/node.tgz" | shasum -a 256 -c -
  tar -xzf "$tmp/node.tgz" -C "$tmp"
  rm -rf "$S/node"
  mv "$tmp/$NODE" "$S/node"
fi

cp release-watch.sh "$S/.release-watch.new"
chmod 755 "$S/.release-watch.new"
mv "$S/.release-watch.new" "$S/release-watch.sh"
for job in release watch; do
  label=org.nonarkara.dog-$job
  # Never replace the job in the middle of a publish.
  if [ $job = release ] && [ -e "$S/pending" ]; then echo "A release is being settled; rerun later." >&2; exit 1; fi
  cp "$label.plist" "$HOME/Library/LaunchAgents/$label.plist"
  launchctl bootout "gui/$(id -u)/$label" 2>/dev/null || true
  for try in 1 2 3 4 5; do # bootout returns before the old job is gone
    launchctl bootstrap "gui/$(id -u)" "$HOME/Library/LaunchAgents/$label.plist" 2>/dev/null && break
    [ $try != 5 ] || { echo "launchd refused $label" >&2; exit 1; }
    sleep 2
  done
  launchctl print "gui/$(id -u)/$label" | grep -E 'state =|run interval'
done
"$S/release-watch.sh" status
