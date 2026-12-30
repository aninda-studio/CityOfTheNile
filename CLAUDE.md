# Working on Civilization of the Nile

A city-building game about ancient Egypt: TypeScript, Preact and PixiJS, in a browser, in an Android app and in Electron. What it must be, and in which order the documents count: `docs/design/notes/pictures.md`, `living-town.md` and `hand-made.md`, then `designer-rulings.md`, then `docs/design/01` to `03`. Facts about Egypt come from `docs/research/visual/` and `docs/research/life/` first.

## The checks

| Command | What it does | Time here |
|---|---|---|
| `npm run typecheck` | types | seconds |
| `npm run lint` (`npm run format` repairs) | style and common faults | seconds |
| `npx vitest run <folder or file>` | the unit tests of what you changed | seconds to minutes |
| `npm test` | all unit tests and whole games played by the computer | about 10 minutes |
| `npm run build && npm run test:e2e` | the built game in Chromium at phone size, both ways up | about 5 minutes |
| `npm run build && ENGINES=1 npm run test:e2e` | a short way through it in the engines of Safari, Firefox and Chrome; needs `npx playwright install webkit firefox` | 1 minute |
| `npm run build && npm --prefix desktop test` | the desktop program; needs `npm --prefix desktop ci` | 1 minute |

GitHub runs all of them for every pull request, builds every package and starts each one (`.github/workflows/ci.yml`). While you work, run what belongs to your change and leave the rest to GitHub.

## Traps

- **The default branch looks like a working branch** (`dev/lucid-planck-skviuh`). Every push to it, a merge too, publishes a new public test build once the tests pass. Work on a branch of your own with a pull request; the owner says yes to each merge. If `CHANGELOG.md` has a section for the version in `package.json`, the merge also publishes a numbered release.
- **The browser and desktop tests read `dist/`.** Without a new `npm run build` they test the old code.
- **`[skip ci]` in a commit message switches off everything**, the pictures too. A green mark can therefore be many commits older than the code. Never put it on the last commit of a piece of work, nor on a change to `art/blender/ORDER`, which orders new pictures.
- **Pushes to `claude/...` are checked through their pull request only.** Without a pull request nothing runs.
- **A passed self-test says nothing about the screen.** It once passed on the Android emulator in front of an empty map. `scripts/ci/map-seen.mjs` now looks at the kept pictures; look at them yourself, too (`emulator-results`, `desktop-results-*`).
- **No unit test compiles a shader.** After a change to one, build and look at one picture: a refused shader shows as an error in the page and a missing map. The Android emulator's renderer also turns the land black, without an error, when a shader holds a list of constants (`shader-texts.test.ts` looks for them).
- **GitHub's machines have no graphics chip**, and most cloud machines have none either. The map is then drawn by the processor and one picture can take a second. Tests wait for the thing itself (`openPlay`, `atRest` and `playOn` in `tests/e2e/helpers.ts`), never for a fixed time. A test that passes here and fails there: run it with `sh scripts/dev/like-github.sh npx playwright test --workers 2 …`, which gives the browser as little processor time as it gets there.
- **A tap right after a flick never reaches the page.** Chromium drops it for about a tenth of a second, which only a test's finger on a fast machine is quick enough to notice. `drag` in `tests/e2e/play.spec.ts` therefore rests before it lifts.
- **`src/art/pictures.json` is written by the picture maker** and fails the style check until `npm run format` has run.
- **Electron does not start as root**, so the desktop tests fail in a root shell. GitHub runs them properly.
- **electron-builder signs nothing in a pull request** unless `CSC_FOR_PULL_REQUEST` is set, not even "ad hoc", and a Mac refuses an unsigned program. The workflow sets it.
- **A new library, typeface or other work by someone else** has to be named in `THIRD-PARTY-NOTICES.md` and on the About screen. Tests ask for libraries and for the makers of recordings; for anything else nothing will remind you. For Android, `android/gradle/verification-metadata.xml` needs its checksum as well (how: `libs.versions.toml`).

## Rules

- When the game changes on purpose, its tests, texts, notes, About screen and notices change in the same pull request. No check is loosened, skipped or deleted to get a pass.
- Words that a player reads are in `src/content/text/`, in UK English, in the voice that `hand-made.md` describes. The name is always written in full.
- The repository is public. No names, addresses, private paths or links to private sessions, in commit messages either.
- No adverts, purchases, accounts, tracking, network access or app permissions. Code is GPL-3.0-or-later, pictures and text are CC BY-SA 4.0.
