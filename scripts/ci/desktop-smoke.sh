#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Takes every package in desktop/out in hand as a player would (installs it, or opens the disk image),
# plays the game's built-in self-test in it and keeps a picture of each window in desktop/out/results.
# Made for GitHub's Windows, macOS and Linux machines: it installs programs, so do not run it at home.
# On Windows it runs in the bash that comes with Git; on macOS bash is an old one (3.2).
set -euo pipefail

NAME='Civilization of the Nile'
COMMAND='civilization-of-the-nile'
OUT="$PWD/desktop/out"
RESULTS="$OUT/results"
mkdir -p "$RESULTS"

# The one package whose name ends like this.
package() {
  local found=("$OUT/$COMMAND"-*-"$1")
  if [ "${#found[@]}" -ne 1 ] || [ ! -f "${found[0]}" ]; then
    echo "::error::There should be one package ending in $1 in desktop/out" >&2
    return 1
  fi
  echo "${found[0]}"
}

# Git's bash says /d/a/file where a Windows program wants D:/a/file.
native() {
  if command -v cygpath > /dev/null; then cygpath -m "$1"; else echo "$1"; fi
}

# self_test <name> <command...>: the program ends with 0 only if the game has passed, and it keeps the
# picture only once the game has answered. (Windows' portable program passes its result on, not its words.)
self_test() {
  local name="$1" code=0
  shift
  "$@" --selftest "--picture=$(native "$RESULTS/$name.png")" > "$RESULTS/$name.txt" 2>&1 || code=$?
  echo "::group::$name"
  cat "$RESULTS/$name.txt"
  echo "::endgroup::"
  if [ "$code" -ne 0 ] || [ ! -s "$RESULTS/$name.png" ]; then
    echo "::error::$name: the self-test failed (it ended with $code)"
    return 1
  fi
  node scripts/ci/map-seen.mjs "$(native "$RESULTS/$name.png")" || return 1
  echo "$name: the self-test passed."
}

try_windows() {
  local setup portable
  setup="$(package windows-x64-setup.exe)"
  portable="$(package windows-x64-portable.exe)"
  # /S installs without asking. Git's bash would take it for a path, hence the variable.
  MSYS_NO_PATHCONV=1 "$setup" /S
  self_test windows-installed "$(cygpath "$LOCALAPPDATA")/Programs/$COMMAND/$NAME.exe"
  self_test windows-portable "$portable"
}

try_macos() {
  local image folder
  image="$(package "macos-$(uname -m | sed s/x86_64/x64/).dmg")"
  folder="$(mktemp -d)"
  hdiutil attach "$image" -nobrowse -readonly -mountpoint "$folder/image" > /dev/null
  ditto "$folder/image/$NAME.app" "$folder/$NAME.app"
  hdiutil detach "$folder/image" > /dev/null
  # Signed for nobody ("ad hoc") unless there is a certificate, but whole: Apple's processors insist.
  codesign --verify --deep --strict --verbose=2 "$folder/$NAME.app"
  self_test macos "$folder/$NAME.app/Contents/MacOS/$NAME"
}

# Ubuntu lets a program set up a sandbox only if there is a rule for it. The .deb brings one along; an
# AppImage cannot, and refuses to start there. For the tests the rule is added, never switched off.
allow_sandbox() {
  if [ "$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2> /dev/null)" != 1 ]; then return; fi
  printf 'abi <abi/4.0>,\nprofile "%s" "%s" flags=(unconfined) {\n  userns,\n}\n' "$1" "$2" |
    sudo apparmor_parser --replace
}

try_linux() {
  local deb image
  deb="$(package linux-x64.deb)"
  image="$(package linux-x64.AppImage)"
  sudo apt-get update -qq
  sudo apt-get install -y -qq "$deb"
  self_test linux-deb xvfb-run -a "$COMMAND"
  # Told to go without its sandbox it must not start.
  xvfb-run -a "$COMMAND" --no-sandbox --selftest > "$RESULTS/linux-without-sandbox.txt" 2>&1 || true
  if ! grep -q 'cannot start safely' "$RESULTS/linux-without-sandbox.txt"; then
    echo "::error::The program did not refuse to start without its sandbox"
    return 1
  fi

  allow_sandbox nile-appimage "$image"
  # Without the system's tool for opening an AppImage it can unpack itself.
  if ! command -v fusermount3 > /dev/null; then export APPIMAGE_EXTRACT_AND_RUN=1; fi
  self_test linux-appimage xvfb-run -a "$image"
}

# The program's behaviour (links, files, permissions, second copy), before it is packed.
try_behaviour() {
  allow_sandbox nile-electron "$PWD/desktop/node_modules/electron/dist/electron"
  xvfb-run -a npm --prefix desktop test
}

case "${RUNNER_OS:?this runs on the machines of GitHub Actions}" in
  Windows) try_windows ;;
  macOS) try_macos ;;
  Linux)
    try_linux
    try_behaviour
    ;;
esac
