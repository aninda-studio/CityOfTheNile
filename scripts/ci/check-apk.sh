#!/usr/bin/env bash
# Asserts facts about the APK that we promise to players: it asks for no permissions and
# supports the Android versions we say it does.
set -euo pipefail

APK="${1:?usage: check-apk.sh <apk>}"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
AAPT2="$(ls "$SDK"/build-tools/*/aapt2 2>/dev/null | sort -V | tail -n 1)"
[ -x "$AAPT2" ] || { echo "::error::aapt2 not found under $SDK/build-tools"; exit 1; }

badging="$("$AAPT2" dump badging "$APK")"
echo "$badging" | grep -E "^(package|sdkVersion|minSdkVersion|targetSdkVersion|application-label:|uses-permission)" || true

if echo "$badging" | grep -q "^uses-permission"; then
  echo "::error::The APK requests permissions, but the game must request none."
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
size=$(stat -c %s "$APK")
echo "APK size: $((size / 1024)) KiB"
echo "APK checks passed."
