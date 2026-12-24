# Technical decisions

24 December 2026. This page records what the game is built with and why. The versions are those pinned in the repository on this date (`package.json`, `android/gradle/libs.versions.toml`, `android/app/build.gradle.kts`, `.github/workflows/ci.yml`); the files are the authority if this page and they ever differ.

## Summary

The game is a web application (HTML, CSS and TypeScript) packed inside a very small Android app. The Android part only shows the web part in a WebView, which is Android's built-in component for displaying web pages inside an app. Nothing is fetched from the internet: every file is inside the app.

## Decisions

| Area | Choice | Why | What was ruled out |
|---|---|---|---|
| Game code | TypeScript 7.1.2 in strict mode, built with Vite 8.4.5 | One language for simulation, drawing and interface; the whole game can be tested in a browser and on GitHub's servers without a phone | A game engine (Godot, Unity): larger downloads, harder to test headlessly, and Unity is not free software |
| Map drawing | Our own 2D canvas renderer; every picture is drawn by code | No image files to license; small download; sharp at any screen density | Sprite sheets drawn by hand or generated (licence and consistency risks); WebGL (not needed at this scale, and more fragile on old phones) |
| Interface | Preact 11.3.0 with plain CSS | Small; ordinary HTML controls give touch targets, text scaling and screen-reader support for free | Drawing the interface in the canvas (loses accessibility); larger frameworks |
| Sound | Web Audio synthesis, no sound files | Nothing to license; a few kilobytes of code | Recorded music and effects |
| Simulation | Pure functions over one state object, own seeded random numbers, whole-number day steps | The same inputs always give the same game, so saved games, replays and automated test players are reliable | Timing by the wall clock; `Math.random` |
| Android shell | Kotlin, one activity, `WebViewAssetLoader` from androidx.webkit 1.18.0; Android Gradle Plugin 9.5.3, Gradle 9.9.4; `compileSdk` and `targetSdk` 37, `minSdk` 26 (Android 8.0) | The loader serves the bundled files from a fixed private `https` address, so web storage works and file access can stay switched off. The app asks for no permissions at all | Capacitor or Cordova (more moving parts than one screen needs); Trusted Web Activity (needs a hosted site and a browser) |
| Saved games | `localStorage` in the WebView, versioned; export and import as a file through the Android file picker | Simple and durable enough for small saves; the player can back up without any account | Cloud saves (would need a server and personal data) |
| Checks | Biome 2.6.12 (formatting and lint), `tsc`, Vitest 5.1.2 with fast-check 5.0.1 (unit, property and whole-game tests), Playwright 1.63.0 with Chromium (the app at phone sizes), Android Lint | All free and open-source; all run on GitHub Actions | Paid device farms |
| Test on Android | GitHub Actions boots an open-source Android (AOSP) emulator, installs the app and runs the game's built-in self-test; screenshots are kept | A real Android system, free, with no proprietary services | Testing only in a desktop browser |
| Publishing | A rolling pre-release named `preview` with the APK files, checksums and screenshots; a web build for GitHub Pages | Anyone can download and try the newest build | App-store publishing (needs the owner's accounts and signing keys) |
| Licences | Code GPL-3.0-or-later; art, text and documents CC BY-SA 4.0 | Keeps the game and anything built from it free | Permissive licences (would allow closed copies with adverts) |

## Known limits

- The release APK is signed with a debug key unless the repository owner adds signing secrets, so it installs for testing but is not suitable for an app store as it stands.
- Speed and memory have been measured in desktop Chromium and on the emulator, not on a range of real phones.
- The WebView on a phone is updated through the system, so very old, never-updated devices may run an older browser engine than the one tested.
