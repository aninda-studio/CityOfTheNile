#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Asserts facts about the release APK that we promise to players: it asks for no permissions,
# supports the Android versions we say it does, is not a debuggable build and weighs less than 25 MB.
# It also reads who signed it: with EXPECT_RELEASE_KEY=true a temporary (debug) key is an error, and in CI the
# answer is passed on as the step output "signed_with" (release or temporary).
set -euo pipefail

APK="${1:?usage: check-apk.sh <apk>}"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
AAPT2="$(ls "$SDK"/build-tools/*/aapt2 2>/dev/null | sort -V | tail -n 1)"
[ -x "$AAPT2" ] || { echo "::error::aapt2 not found under $SDK/build-tools"; exit 1; }
APKSIGNER="$(dirname "$AAPT2")/apksigner"
[ -x "$APKSIGNER" ] || { echo "::error::apksigner not found beside $AAPT2"; exit 1; }

badging="$("$AAPT2" dump badging "$APK")"
echo "$badging" | grep -E "^(package|sdkVersion|minSdkVersion|targetSdkVersion|application-label:|uses-permission)" || true

if echo "$badging" | grep -q "^uses-permission"; then
  echo "::error::The APK requests permissions, but the game must request none."
  exit 1
fi
if echo "$badging" | grep -q "^application-debuggable"; then
  echo "::error::The APK is debuggable; a release must not be."
  exit 1
fi
min="$(echo "$badging" | sed -n "s/^\(sdkVersion\|minSdkVersion\):'\([0-9]*\)'.*/\2/p" | head -n 1)"
if [ "$min" != "26" ]; then
  echo "::error::Unexpected minimum Android API level: '$min' (expected 26)."
  exit 1
fi
if ! unzip -l "$APK" | grep -q "assets/www/index.html"; then
  echo "::error::The web bundle is missing from the APK."
  exit 1
fi
certs="$("$APKSIGNER" verify --print-certs "$APK")" || { echo "::error::The APK's signature does not verify."; exit 1; }
if ! echo "$certs" | grep -q "certificate DN:"; then
  echo "::error::Could not read who signed the APK."
  exit 1
fi
if echo "$certs" | grep -q "certificate DN:.*CN=Android Debug"; then signed_with=temporary; else signed_with=release; fi
echo "Signed with: $signed_with key"
if [ "${EXPECT_RELEASE_KEY:-false}" = "true" ] && [ "$signed_with" != "release" ]; then
  echo "::error::The release key was expected, but the APK is signed with a temporary key."
  exit 1
fi
if [ -n "${GITHUB_OUTPUT:-}" ]; then echo "signed_with=$signed_with" >> "$GITHUB_OUTPUT"; fi
size=$(stat -c %s "$APK")
echo "APK size: $((size / 1024)) KiB"
if [ "$size" -ge 25000000 ]; then
  echo "::error::The APK weighs $size bytes, but it must stay under 25 MB (docs/design/notes/pictures.md, decision 7)."
  exit 1
fi
echo "APK checks passed."
