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
| [AndroidX](https://developer.android.com/jetpack/androidx) | Connects the game to Android, and hands its files to the part of Android that shows web pages | The Android Open Source Project; parts of its WebKit library: The Chromium Authors | Apache 2.0 |
| [Kotlin](https://github.com/JetBrains/kotlin), [coroutines](https://github.com/Kotlin/kotlinx.coroutines), [serialization](https://github.com/Kotlin/kotlinx.serialization) and [annotations](https://github.com/JetBrains/java-annotations) | The language of the app and what AndroidX needs of it | JetBrains s.r.o. and contributors | Apache 2.0 |
| [ListenableFuture](https://github.com/google/guava), a single file of Guava | Needed by AndroidX | (c) 2007 The Guava Authors | Apache 2.0 |
| [JSpecify](https://github.com/jspecify/jspecify) | Needed by AndroidX | (c) 2018-2022 The JSpecify Authors | Apache 2.0 |

## In the programs for Windows, macOS and Linux

| Work | What it does here | Copyright | Licence |
|---|---|---|---|
| [Electron](https://github.com/electron/electron) | Shows the game in a window of its own | (c) Electron contributors; (c) 2013-2020 GitHub Inc. | MIT |
| [Chromium](https://www.chromium.org/) and its many parts, inside Electron | The browser engine | The Chromium Authors and others | Several, all listed in the file named below |
| [AppImage runtime](https://github.com/AppImage/type2-runtime), in the `.AppImage` file for Linux only | Starts the file without installing it | (c) 2004-23 probonopd | MIT; it also holds squashfuse, libfuse (LGPL 2), zstd, zlib, musl and mimalloc, and names their licences itself |

The two files for Windows are made with an installer. These parts of it are in them:

| Work | What it does here | Copyright | Licence |
|---|---|---|---|
| [NSIS](https://nsis.sourceforge.io/) | Installs the game, or unpacks it for the portable file | (c) 1999-2018 Contributors | zlib/libpng |
| [StdUtils](https://github.com/lordmulder/stdutils), a plug-in | Starts the game when the installer has finished | (c) 2004-2018 LoRd_MuldeR | LGPL 2.1 or later |
| [Nsis7z](https://nsis.sourceforge.io/Nsis7z_plug-in), a plug-in with a part of [7-Zip](https://www.7-zip.org/) | Unpacks the files | (c) 1999-2016 Igor Pavlov, Nik Medved, Marek Mizanin, Stuart Welch | LGPL 2.1 or later |
| [Elevate](https://github.com/jpassing/elevate) (`elevate.exe`) | Comes with the installer; the game does not use it | (c) 2007 Johannes Passing | MIT |

The setup file for Windows also holds two small plug-ins of NSIS that came without a licence text, and we
have found none: SpiderBanner by JasonFriday13, which shows how far the installation has come, and WinShell,
which keeps the shortcut and the program together in the taskbar.

Electron's licence (`LICENSE.electron.txt`) and those of Chromium (`LICENSES.chromium.html`) are in each
package, too.

## In the source code only

| Work | What it does here | Copyright | Licence |
|---|---|---|---|
| [Gradle wrapper](https://github.com/gradle/gradle) (`android/gradlew`, `android/gradlew.bat`, `android/gradle/wrapper/`) | Fetches the tool that builds the Android app | (c) 2015-2021 the original authors | Apache 2.0 |

The game was made with other free tools, too, Blender among them. None of their files is in it.
