#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Runs a command with as little processor time as a browser test gets on GitHub, to see here what fails only there:
#
#   sh scripts/dev/like-github.sh npx playwright test --trace off --workers 2 tests/e2e/scene.spec.ts
#
# Those machines have no graphics chip, and what a chip would do takes the browser far longer there than on most
# machines people work on. Three quarters of one core for two tests at a time gave the times of GitHub's own run of
# 27 December 2026 (a home placed and taken back: 59 seconds here, 52 there). Another share, in hundredths of a core:
# SHARE=40 sh scripts/dev/like-github.sh ...
#
# Needs root and the older kind of control groups (/sys/fs/cgroup/cpu), which cloud containers usually have.
set -eu
group=/sys/fs/cgroup/cpu/like-github
mkdir -p "$group"
echo 20000 > "$group/cpu.cfs_period_us"
echo $((${SHARE:-75} * 200)) > "$group/cpu.cfs_quota_us"
echo $$ > "$group/cgroup.procs"
exec "$@"
