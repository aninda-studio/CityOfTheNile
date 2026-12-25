# Civilization of the Nile

A free city-building game about ancient Egypt. You settle on the river bank, sow where the flood has been, store grain against lean years and, in time, raise great works. It plays without the internet on Android, Windows, macOS and Linux, and in a web browser.

**It is not finished.** What you can take today are test builds: they play, and they change from one to the next.

No adverts, no purchases, no accounts, no tracking. The game talks to nobody, and the Android app asks for no permission.

## Get the game

The [newest test build](https://github.com/aninda-studio/CityOfTheNile/releases/tag/preview) has a file for each system and a table that says which one is yours.

In a browser, also on an iPhone or iPad, nothing has to be installed: <https://aninda-studio.github.io/CityOfTheNile/>. If there is nothing at that address yet, the web version has not been switched on; take a file instead. On an iPhone or iPad, add the game to the Home Screen from the browser's Share menu, or Apple will clear away your saved games when you have not played for a while.

### What your device will ask

The game does not come from an app shop, and it carries no certificate that Apple or Microsoft would know. So each system asks once whether you trust it.

- **Android** asks whether the browser, or the app you opened the file with, may install apps. Allow it, go back and install. You can take the permission away again afterwards.
- **Windows** may say "Windows protected your PC". Choose **More info**, then **Run anyway**. Where Smart App Control is switched on, Windows 11 may refuse altogether; play in the browser then.
- **macOS** refuses the first time. Open **System Settings**, then **Privacy & Security**, scroll down to **Security** and choose **Open Anyway** within an hour of trying.
- **Ubuntu, Debian, Linux Mint**: open the `.deb` with the software installer, or run `sudo apt install ./` followed by its name.
- **Another Linux**: allow the `.AppImage` to run as a program (in its Properties, or with `chmod +x`) and open it. Ubuntu does not let an AppImage set up the protection the game insists on, so take the `.deb` there.

### Take a saved game to another device

1. In the game, open the **Menu**, then **Save**, then **Save to a file**.
2. Carry the file to the other device in any way you like.
3. Start any mission there, open the **Menu**, then **Load**, then **Load from a file**.

## How it was made

By an AI system, at the request and under the direction of the project's owner: [how this project was made](docs/process/README.md). The history rests on [the research](docs/research/README.md), which says for every document how it was checked and what stayed uncertain.

## Build it yourself

You need [Node.js](https://nodejs.org) 22.12 or later.

```
npm ci              fetch the parts
npm run dev         play while you change things
npm run build       make the web version in dist/
```

- **Android app** (needs Java 21 and the Android SDK): `npm run build:android-assets`, then in `android/` `./gradlew :app:assembleDebug`.
- **Program for your computer**: `npm run build`, then in `desktop/` `npm ci` and `npm run package`.
- The checks, and the traps in them, are in [`CLAUDE.md`](CLAUDE.md). The pictures have a [workshop of their own](art/README.md).

## Licences

The program is under GPL-3.0-or-later ([`LICENSE`](LICENSE)). Pictures, text and documentation are under [CC BY-SA 4.0](LICENSES/CC-BY-SA-4.0.txt). The work of others in the game is named in [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md).
