# Review fixes: the Android shell and the build

Tests for this area are in `scripts/ci/shell.test.ts` (`npx vitest run scripts/ci`).

## Progress

- **shell-3** fixed in the app. Cloud backup excludes every kind of folder; a transfer between two phones carries only the WebView's Local Storage (saves and settings). The `<cloud-backup>` section must stay: Android's documentation says a mode without rules is fully enabled, so the reviewer's first suggestion (remove the include) would have copied everything. Android 9 to 11 have their own file (`res/xml-v28`), Android 8 copies nothing. Test: "saved games stay on the device". The About sentence was put right by the engineer who owns the texts; it matches what the app now does.
- **shell-7** fixed: `MetricsOptOut` in the manifest. Test: "opts out of the WebView reports".
- **shell-8** fixed: `<queries>`, the bridge's `openExternal` and the way to the browser are gone; other addresses are refused. Test: "has no way to hand an address to the browser". Left for others: the unused `openExternal` in `src/app/native.ts` (harmless: the call is caught) and its mention in `02-technical-design.md` and `app.md`.
- **shell-9** fixed: release key only on the default branch, two actions pinned, `check-apk.sh` refuses a debuggable package and reads the signer, the release note says which key was used. Tests: "the workflow", "check-apk.sh".
- **shell-10** fixed: current versions of the Pages actions; `pages-check` asks GitHub whether Pages is on, and `continue-on-error` is gone. Test: "does not hide a failed job".
- **shell-11** fixed for Android: `android/gradle/verification-metadata.xml` lists the checksum of every library the build fetches. A build from an empty cache passes with it, and a build with one altered checksum stops. Test: "are checked against recorded checksums". Left for the owner of `package.json` and `package-lock.json`: writing `@types/node` as exactly `22.20.8` in both (the lock file already holds that version).

## What could not be tried here

- No phone: that Android really skips the cloud backup and carries the saves to a new phone was read from Android's documentation and source, and seen in the compiled package, but not watched on a device.
- The workflow has not run on GitHub since these changes. Its scripts were tried here with stand-ins for GitHub's answers, and the release signing with a throw-away key.

## Worth knowing

- Someone who can push a branch can also change the workflow file in it, so the condition on the default branch is not a complete lock. For that, the owner has to move the signing secrets into a GitHub environment that only the default branch may use.
- Android 16 (QPR2) and later can transfer app data to an iPhone. The rules say nothing about it, because Android asks for the details of a matching iPhone app and there is none.
