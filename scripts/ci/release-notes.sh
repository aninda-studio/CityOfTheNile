#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Decides whether the version in package.json is waiting to be published, and writes its notes.
# It is waiting if CHANGELOG.md has a section headed "## <version>" and GitHub has no release
# "v<version>" yet. Usage: release-notes.sh <file for the notes>. In CI the answer is passed on
# as the step outputs "publish" (true or false) and "version".
set -euo pipefail

NOTES="${1:?usage: release-notes.sh <file for the notes>}"
VERSION="$(node -p "require('./package.json').version")"

answer() {
  echo "$2"
  if [ -n "${GITHUB_OUTPUT:-}" ]; then
    echo "publish=$1" >> "$GITHUB_OUTPUT"
    echo "version=$VERSION" >> "$GITHUB_OUTPUT"
  fi
  exit 0
}

# The section runs from its heading to the next heading of the same level.
section="$(awk -v version="$VERSION" '
  /^## / { inside = ($2 == version); next }
  inside { print }
' CHANGELOG.md 2>/dev/null || true)"

if [ -z "${section//[[:space:]]/}" ]; then
  answer false "Version $VERSION has no section in CHANGELOG.md: nothing to publish."
fi

# A missing release is the one answer that means "not published yet"; any other trouble is an error.
if gh release view "v$VERSION" --json tagName > /dev/null 2> release-error.txt; then
  answer false "Version $VERSION has been published already."
elif ! grep -qi "release not found\|HTTP 404" release-error.txt; then
  cat release-error.txt
  echo "::error::Could not find out whether version $VERSION has been published."
  exit 1
fi

{
  echo "$section" | sed -e '/./,$!d'
  echo
  echo "**To install on an Android phone** (Android 8.0 or later): download the \`.apk\` file below and open it. Android will ask you to allow installing from outside a shop."
} > "$NOTES"
answer true "Version $VERSION is waiting to be published."
