#!/usr/bin/env bash
# Install the extension from a COMMITTED revision, never from the working tree.
#
#     ./install.sh              # HEAD
#     ./install.sh v0.1         # a tag
#     ./install.sh origin/main  # exactly what is on GitHub (git fetch first)
#
# The files are taken with git archive, packed with gnome-extensions, and
# installed as a copy under ~/.local/share/gnome-shell/extensions. Half-edited
# files in the checkout can therefore never reach the live shell. The new
# code loads at the next login (GNOME Shell on Wayland cannot restart).
set -euo pipefail
ref="${1:-HEAD}"
here="$(cd "$(dirname "$0")" && pwd)"
uuid="$(python3 -I -c 'import json,sys; print(json.load(open(sys.argv[1]))["uuid"])' "$here/metadata.json")"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

git -C "$here" rev-parse --verify --quiet "$ref^{commit}" >/dev/null \
  || { echo "no such commit: $ref" >&2; exit 1; }
git -C "$here" archive "$ref" extension.js prefs.js metadata.json LICENSE schemas | tar -x -C "$tmp"
gnome-extensions pack --force --extra-source=LICENSE --out-dir="$tmp" "$tmp" >/dev/null
gnome-extensions install --force "$tmp/$uuid.shell-extension.zip"
echo "installed $uuid from $(git -C "$here" rev-parse --short "$ref") ($ref); log out and in to load it"
