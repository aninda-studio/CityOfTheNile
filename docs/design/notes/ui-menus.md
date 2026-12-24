# The menus and the flow of a mission: notes for the next engineers

Written on 24 December 2026. This covers sections 2 and 3 of `docs/design/03-interface.md`: the
title, the missions, the briefing, the history card, the pause menu with saving and loading, the
settings, About and sources, the end of a mission and the guide's card.

## What is where

| File | What it holds |
| --- | --- |
| `src/ui/menus/Title.tsx` | The title: the name on a plaque over the valley; Continue (only with an automatic save), Missions, Free building, Settings, About and sources. |
| `src/ui/menus/valley.ts`, `TitleValley.tsx` | The valley behind the title. A small real game (44 by 56 tiles, made in about 10 ms), stepped to harvest time and drawn by the real renderer. It drifts slowly; with reduced motion it is drawn once and left. |
| `src/ui/menus/Missions.tsx` | The missions in order as cards, then free building. The difficulty at the top. |
| `src/ui/menus/Briefing.tsx` | Place and date, the situation, the goals, the mastery goals, the difficulty, "Read the history", Start. |
| `src/ui/menus/HistoryCard.tsx` | `HistoryBody` (the card's contents) and `HistorySheet` (the card in a sheet). Used by the briefing and by the pause menu. |
| `src/ui/menus/PauseMenu.tsx` | Resume, Save, Load, Settings, The history, Leave the mission. Leaving asks first. |
| `src/ui/menus/Saves.tsx` | `SaveList`: the places of saved games, for saving or for loading, with the refusals. |
| `src/ui/menus/SettingsScreen.tsx` | The seven settings in three groups. Each takes effect at the tap. |
| `src/ui/menus/About.tsx` | The game, the independent-project sentence, licences, how it was made, the music line, the notes on the history, the sources by subject. |
| `src/ui/menus/End.tsx` | The end of a mission, won or lost, and the tips after a loss (`tipsFor`). |
| `src/ui/menus/TutorialCard.tsx` | The guide's card and the ring round the control a step points at. |
| `src/ui/menus/parts.tsx` | Shared pieces: `Page` (head, scrolling body, foot), `DifficultyPicker`, `GoalList`, `Paragraphs`, `Sign`, `useProgress`. |
| `src/ui/menus/missions.ts` | What the screens need to know about missions, saves and difficulty, with no drawing. |
| `src/ui/menus/text.ts` | `t`, `optional`, `hasText` for the menus. |
| `src/ui/menus/menus.css` | Every style of the menus. All classes begin with `m-`. |
| `src/content/text/ui.en.ts` | Every word of the menus, keys `ui.*`. |
| `tests/e2e/menus.spec.ts` | The Playwright tests (13 tests, run on both phone projects). |
| `scripts/dev/shot-menus.mjs` | Screenshots of every menu at three sizes, into `test-results/menus/`. |

`src/ui/menus/index.ts` (the register) is unchanged, and so is every component's name and props.

## How things are decided

- **Missions are data.** The campaign is `content.missions` sorted by `order`, without the mission
  whose text root is `mission.free`; that one is free building. Today the content holds only that
  one, so the missions screen shows one card. `missionOpen` (`src/app/progress.ts`) decides locks.
- **Free building** is reached from the title through its briefing, where the difficulty is chosen,
  and is also the last card on the missions screen.
- **Difficulty.** One line for the chosen difficulty, worked out from `K.diffFloodSpread`,
  `K.diffStartStock` and `K.diffPatience` (`difficultyLine` in `missions.ts`), so it stays true if
  the numbers change. For a campaign mission it is chosen on the missions screen and repeated on the
  briefing; for free building it is chosen on the briefing.
- **Goals before the start** are read from a first day made with `newGame` (kept per mission and
  difficulty), so the wording is the core's own.
- **Saving.** Three places for the player; the automatic save is shown only for loading. A place
  shows the mission, the date in the game, the people and when it was saved. Saving over a game and
  loading both ask first, in the list itself. A refusal is shown under the place that was touched:
  the core's own sentence if it gives one, otherwise `ui.save.why.<code>` (empty, damaged, tooNew,
  full, unavailable, cancelled), otherwise `ui.save.why.other`.
- **Leaving** asks first and says the game is saved (or, where the device keeps nothing, that it
  will be lost). The second button is `data-act="leave-sure"`.
- **The end screen** takes its facts from the session: the loss reason is the core's sentence
  `log.lost.<reason>`; the two tips come from what went wrong (the reason, the worst parts of ma'at,
  hunger, the last flood), with general ones to fill up.
- **The guide's card** sits where the play screen puts `.tutorial-card`. It shows Next only when the
  step waits for a tap. The ring is a box of its own that lets every touch through and hides when
  something covers the control.
- **Styles.** `menus.css` is loaded before `theme.css` (the order of imports in `main.tsx`), so a
  rule that overrides the theme needs two classes. No flex `gap` (old WebViews): grids or margins.

## Text keys the menus read from the content

| Key | Used for | If missing |
| --- | --- | --- |
| `<root>.title`, `.place`, `.date`, `.brief` | Cards, briefing, pause menu, end screen | (expected) |
| `<root>.line` | The one line on a mission's card | The first sentence of `.brief` |
| `<root>.known`, `.unsure`, `.changed` | The three parts of the history card | The part is left out |
| `<root>.sources` | A line above the sources on the history card | Left out |
| `<root>.after` | "What came after" on the won screen | Left out |
| `<step id>.title`, `<step id>.text`, or `<step id>` alone | The guide's card | The title is left out |
| `log.lost.<reason>` | Why the mission was lost | (core's) |
| `note.*`, `note.sources.*` | About the history; sources | (history table's) |

`MissionDef.historyCards` is read as a list of text keys: a key that is the title of a group in
`SOURCES` shows that group's works; any other key that has text is shown as a note, under the
building's or thing's name for a `.h` key, or under `ui.note.<name>` for a `note.<name>` key. The
card always ends with a line that points to the full list of sources under About and sources.

## Marks for tests

`data-screen` on every screen (`title`, `missions`, `briefing`, `settings`, `about`, `end`);
`data-act` on every button (`continue`, `missions`, `free`, `settings`, `about`, `back`, `start`,
`history`, `resume`, `save`, `load`, `leave`, `stay`, `leave-sure`, `ask-cancel`, `save-sure`,
`load-sure`, `quieter`, `louder`, `title`, `play-on`, `next`, `again`, `tutorial-next`);
`data-mission` and `data-state` (`open`, `won`, `locked`) on a mission's card; `data-difficulty`;
`data-setting`; `data-slot`, `data-slot-detail` (`game`, `saved`), `data-said` (`good`, `bad`);
`data-sheet` (`pause`, `save`, `load`, `history`); `data-history`, `data-part`; `data-outcome`,
`data-loss`, `data-tip`.

## Changes needed in files that are not mine

1. `tests/e2e/play.spec.ts`, the back-button test (about line 430): leaving now asks first, as the
   design requires, so after `pause.locator('[data-act="leave"]').tap()` it needs
   `await page.locator('[data-act="leave-sure"]').tap();`. Until then that test fails on both
   projects.
2. `scripts/dev/shot-app.mjs`: the title's Free building button now leads to the briefing, so the
   script must also tap `[data-act="start"]` (the `startMission` helper of `play.spec.ts` already
   does).
3. `src/content/text/index.ts`: add `TEXT` from `./ui.en` to the tables. The menus work without it
   (they read the table directly), but the check of text keys will not see `ui.*` until then.
4. `src/app/session.ts` or `src/app/contract.ts`: leaving a lost game saves it, so Continue on the
   title then opens a lost town. Either do not keep a lost game as the automatic save, or let
   `SaveInfo` carry the outcome so the title can leave Continue out.
5. `src/ui/panels/HistoryPanel.tsx` (a stand-in) can draw `HistoryBody` from
   `src/ui/menus/HistoryCard`. The pause menu shows the card itself and does not call
   `openPanel('history')`.
6. Content: goal sentences keep "(now 24)" after the goal is reached, which reads oddly on the end
   screen; `goal.exports` still says "deben"; the meaning of `MissionDef.historyCards` should be
   written down in `src/core/types.ts` (see above for how the menus read it).
7. The play screen in landscape (915 by 412): two tests of `play.spec.ts` ("a refused spot says
   why", "a building card opens on a tap") find no home that a finger can reach, because the first
   homes lie under the side buttons. No element of the menus is on that screen.

## Known limits

- (Put right by the first integration package: "Save to a file" and "Load from a file" stand on the
  pause menu's save and load sheets.)
- Named saves can be loaded only from the pause menu. The title has Continue alone, as the design
  lists.
- Volumes move in fifths.
- `note.music` is not repeated under "About the history": the music line stands under "How it was
  made".
- Small capitals in headings fall back to the device's font; on the development machine some
  letters look uneven. Not checked on an Android device.
- The screenshots and the tests of the menus replace the page's missions by samples (copies of the
  development mission: three of a campaign and three free valleys), so that neither changes with the
  campaign.

## To see and to check

```
node scripts/dev/shot-menus.mjs            # all sizes; --size small|portrait|landscape, --only a,b
npx vite build && npx playwright test tests/e2e/menus.spec.ts
```

Playwright empties `test-results/` when it starts, so take the screenshots after the tests.

## After the first integration package (24 December 2026)

See `integration.md`. All seven changes asked for under "Changes needed in files that are not mine"
are done. What changed in the menus:

- **Which missions are shown** is decided in `src/app/missions.ts`: a hidden mission never, a mission
  whose id begins with "free" as a valley for free building, the rest as the campaign in `order`.
  `missions.ts` here passes that on (`campaign`, `freeValleys`, `nextMission`, `isFree`).
- **Free building.** The title shows the button only when the content has a valley. The briefing
  shows `SizePicker` (`[data-part="size"]`, buttons `[data-size="<id>"]`) beside the difficulty when
  there are two valleys or more, and keeps the choice on the device (`readFreeChoice`,
  `rememberFreeChoice`).
- **Continue** is offered only for a mission still being played: the session no longer keeps a
  finished one as the automatic save.
- **Files.** `SaveList` ends with "Save to a file" or "Load from a file" (`[data-act="save-file"]`,
  `[data-act="load-file"]`), which call `saveToFile` and `loadFromFile` of `src/app/session.ts`. A
  refusal reads as `ui.save.why.<code>`; choosing no file is said plainly too
  (`ui.save.why.cancelled`), since nothing has changed.
- **Goals** are worded by `goalSentence` (`src/ui/goals.ts`): the count in brackets goes once the
  goal is reached.
- **The history card** lists a mission's own sources (`<root>.sources`, one to a line) and is the
  one history sheet of the game; About shows every group of `SOURCES` and the credit for the music.