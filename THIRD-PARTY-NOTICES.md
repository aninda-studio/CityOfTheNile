# The work of others in Civilization of the Nile

The game's own program is under the GNU General Public License, version 3 or any later version
(`LICENSE`); its pictures and writing are under CC BY-SA 4.0 (`LICENSES/CC-BY-SA-4.0.txt`). What follows
was made by other people. It stays under their licences, and they have nothing to do with this project
beyond that.

This file and the texts in `LICENSES/` travel with every copy of the game: in the folder `licences` on the
website and in the Android app, and in the `resources` folder of the programs for Windows, macOS and Linux.
The full notice of each library in the game itself is in `licences-of-libraries.md`, which the build writes
from the libraries that it packed.

## In every copy of the game

| Work | What it does here | Copyright | Licence |
|---|---|---|---|
| [PixiJS](https://github.com/pixijs/pixijs) | Draws the map | (c) 2013-2023 Mathew Groves, Chad Engler | MIT |
| [Preact](https://github.com/preactjs/preact) | Draws the menus and panels | (c) 2015-present Jason Miller | MIT |
| [colord](https://github.com/omgovich/colord) | Reads colours, for PixiJS | (c) 2020 Vlad Shilov | MIT |
| [eventemitter3](https://github.com/primus/eventemitter3) | Passes messages, for PixiJS | (c) 2014 Arnout Kazemier | MIT |
| [ismobilejs](https://github.com/kaimallea/isMobile) | Tells a phone from a computer, for PixiJS | (c) 2019 Kai Mallea | MIT |

## In the Android app

| Work | What it does here | Copyright | Licence |
|---|---|---|---|
| [AndroidX](https://developer.android.com/jetpack/androidx) | Shows the game in a window of Android | The Android Open Source Project; parts of its WebKit library: The Chromium Authors | Apache 2.0 |
| [Kotlin](https://github.com/JetBrains/kotlin), [coroutines](https://github.com/Kotlin/kotlinx.coroutines), [serialization](https://github.com/Kotlin/kotlinx.serialization) and [annotations](https://github.com/JetBrains/java-annotations) | The language of the app and what AndroidX needs of it | JetBrains s.r.o. and contributors | Apache 2.0 |
| [ListenableFuture](https://github.com/google/guava), a single file of Guava | Needed by AndroidX | (c) 2007 The Guava Authors | Apache 2.0 |
| [JSpecify](https://github.com/jspecify/jspecify) | Needed by AndroidX | (c) 2018-2022 The JSpecify Authors | Apache 2.0 |

## In the programs for Windows, macOS and Linux

| Work | What it does here | Copyright | Licence |
|---|---|---|---|
| [Electron](https://github.com/electron/electron) | Shows the game in a window of its own | (c) Electron contributors; (c) 2013-2020 GitHub Inc. | MIT |
| [Chromium](https://www.chromium.org/) and its many parts, inside Electron | The browser engine | The Chromium Authors and others | Several, all listed in the file named below |
| [AppImage runtime](https://github.com/AppImage/type2-runtime), in the `.AppImage` file for Linux only | Starts the file without installing it | (c) 2004-23 probonopd | MIT; it holds squashfuse, libfuse and zstd and names their licences itself |

Electron's licence (`LICENSE.electron.txt`) and those of Chromium (`LICENSES.chromium.html`) are in each
package, too.

## In the source code only

| Work | What it does here | Copyright | Licence |
|---|---|---|---|
| [Gradle wrapper](https://github.com/gradle/gradle) (`android/gradlew`, `android/gradlew.bat`, `android/gradle/wrapper/`) | Fetches the tool that builds the Android app | (c) 2015-2021 the original authors | Apache 2.0 |

The game was made with other free tools, too, Blender among them. None of their files is in it.
