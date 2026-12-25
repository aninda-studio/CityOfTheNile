#!/usr/bin/env bash
# Installs the debug APK on the running emulator, starts the game in self-test mode and
# checks the verdict the game prints to the Android log, and that the screen shows the map.
# Screenshots and the log are written to ./emulator-artifacts for upload.
set -uo pipefail

APK="${1:-android/app/build/outputs/apk/debug/app-debug.apk}"
PKG="io.github.anindastudio.civilizationofthenile.debug"
ACTIVITY="io.github.anindastudio.civilizationofthenile.MainActivity"
OUT="emulator-artifacts"
mkdir -p "$OUT"

echo "::group::Device"
adb shell getprop ro.build.version.release
adb shell getprop ro.build.version.sdk
adb shell dumpsys package com.android.webview 2>/dev/null | grep -m1 versionName || true
adb shell dumpsys package com.google.android.webview 2>/dev/null | grep -m1 versionName || true
echo "::endgroup::"

# Skip Android's one-off "Viewing full screen" hint so screenshots show the game.
adb shell settings put secure immersive_mode_confirmations confirmed || true

adb install -r "$APK" || { echo "::error::APK install failed"; exit 1; }
adb logcat -c || true
adb shell am start -W -n "$PKG/$ACTIVITY" --es nile_args "selftest=1" || { echo "::error::Could not start the app"; exit 1; }

verdict=""
for i in $(seq 1 90); do
  line="$(adb logcat -d -s NileJS:V 2>/dev/null | grep -m1 'NILE_SELFTEST' || true)"
  if [ -n "$line" ]; then verdict="$line"; break; fi
  if [ "$i" = "10" ] || [ "$i" = "30" ]; then adb exec-out screencap -p > "$OUT/progress-$i.png" || true; fi
  sleep 2
done

sleep 2
adb exec-out screencap -p > "$OUT/final.png" || true
adb logcat -d > "$OUT/logcat.txt" || true
adb logcat -d -s NileJS:V Nile:V > "$OUT/game-log.txt" || true
adb shell dumpsys gfxinfo "$PKG" > "$OUT/gfxinfo.txt" 2>/dev/null || true

status=0
if grep -q "FATAL EXCEPTION" "$OUT/logcat.txt"; then
  echo "::error::The app crashed (FATAL EXCEPTION in logcat)"
  grep -A 20 "FATAL EXCEPTION" "$OUT/logcat.txt" | head -60
  status=1
fi
# The game may be in good order behind an empty map.
node scripts/ci/map-seen.mjs "$OUT/final.png" || status=1
if [ -z "$verdict" ]; then
  echo "::error::The game printed no self-test verdict within 3 minutes"
  tail -40 "$OUT/game-log.txt"
  status=1
elif echo "$verdict" | grep -q "NILE_SELFTEST PASS"; then
  echo "Self-test passed on the emulator: $verdict"
else
  echo "::error::Self-test failed on the emulator: $verdict"
  tail -60 "$OUT/game-log.txt"
  status=1
fi
exit $status
