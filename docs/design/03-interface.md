# Civilization of the Nile: interface design

Version 0.1, 24 December 2026. This document fixes the screens, the layout of the play screen, the touch rules and the files of the app and interface layers. It follows section 15 of the game design and section 7 of the technical design. The code contract is `src/app/contract.ts`.

## 1. Rules that hold everywhere

- **Touch first.** Every control is at least 48 by 48 dp, with 8 dp between neighbours. Nothing depends on hover, a keyboard, a right click or a long press. (Keys and the mouse wheel work in a desktop browser as an extra.)
- **Thumb reach.** Actions sit in the bottom third of the screen in portrait. Confirm is on the right, cancel on the left, and they never swap.
- **A finger never hides what it is placing.** The thing being placed stays in the middle of the screen, clear of the thumb, and is confirmed with a button.
- **Words with every picture.** Icons carry a label or a number. Colour is never the only signal: allowed and refused, wet and dry, in reach and out of reach differ in shape, pattern or text as well.
- **Text** is never smaller than 14 sp for body and 12 sp for a caption under an icon; a large-text setting adds 20 per cent. Contrast is at least 4.5 to 1.
- **Plain words.** A panel says what is happening and what to do about it ("No store room: build a storehouse"). No codes, no jargon.
- **Nothing is lost.** The game saves itself at each new season, when the app goes to the background and when a mission is left. Demolishing asks first. The last placement can be undone.
- **Calm.** Motion is short (150 to 250 ms) and can be reduced in the settings. No flashing. Sound is optional.
- **Both ways up.** Portrait is the main layout. In landscape, sheets open on the right-hand side instead of from the bottom, and the bars keep their places.
- **Safe areas.** The top strip and the bottom bar keep clear of notches and gesture bars, using the insets from the native bridge or CSS `env(safe-area-inset-*)`.
- All text shown to players comes from the text tables through `tr(key, args)`. Nothing is written inline in a component.

## 2. Screens

| Screen | What it holds |
|---|---|
| Title | The name, a painted valley behind it, and: Continue (if there is an autosave), Missions, Free building, Settings, About and sources |
| Missions | The eight missions in order as cards: place, date, one line, won or not, mastery marks. A mission opens when the one before is won; the first two are always open. Difficulty is chosen here (gentle, standard, hard) |
| Briefing | Place and date, the situation in three or four sentences, the goals, and a button to the history card. Start |
| Play | The map with the controls of section 3 |
| End of mission | Won: what was achieved, mastery goals, the afterword, Next mission. Lost: why, in one sentence, two tips, Try again |
| Settings | Music and sound volume, reduced motion, slow down for decisions, large text, vibration, keep the screen on |
| About and sources | What the game is, licences, how it was made, the list of history sources, privacy (no data leaves the device) |

The Android back button closes the top sheet, then cancels placing, then opens the pause menu, then (on the title screen) leaves the app.

## 3. The play screen

```
+--------------------------------------------------+
| [season ring + date] [river] [people] [food] [ma'at]   [goals]  |  top strip
| alerts (up to three, most serious first)                         |
|                                                                  |
|                         the map                                  |
|                                                                  |
|                                        [lens] [speed] [menu]     |  right-hand column
| [Homes] [Food] [Water] [Materials] [Crafts] [Stores] [Civic] ... |  bottom bar (scrolls sideways)
+--------------------------------------------------+
```

### Top strip

Five chips, each a picture, a number and a short label; a tap opens the panel behind it.

| Chip | Shows | Opens |
|---|---|---|
| Season | A ring divided into the three seasons and the five days, with a marker for today; the month and year under it | Calendar and river panel |
| River | The level in cubits now; before and during the flood, the forecast range | Calendar and river panel |
| People | People, and free workers in brackets | Labour panel |
| Food | Days of food in store; amber under 60 days, red under 20, with a word ("low") | Stores panel |
| Ma'at | The value and an arrow for the direction it is moving | Ma'at panel |

At the right, a goals chip ("Goals 2 of 4") opens the goals panel.

### Alerts

Up to three lines under the top strip, most serious first, each with an icon and a sentence. A tap moves the map to the place and opens the card for it. "2 more" opens the log.

### Right-hand column

- **Lens** button: opens a small menu (none, flood, water, reach). The flood lens has a stepper from 10 to 22 cubits and a line of text: "A flood of 17 cubits would cover the marked ground." The reach lens asks which service.
- **Speed**: pause, 1, 3, 8, as one control that shows the present speed. A second tap on the present speed pauses.
- **Menu**: the pause menu (resume, save, load, settings, history card, leave the mission).

### Bottom bar

One button for each build category that has something to offer in this mission, then **Tools** (road, grain field, flax field, dike, canal, clear) and **More** (labour, stores, knowledge, trade, log). The bar scrolls sideways if it must.

### Build sheet

A tap on a category opens a sheet of large tiles, two to a row in portrait: the building's picture, its name, its cost as small pictures with numbers, the hands it needs, and one line on what it is for. A building that cannot be chosen yet is shown dimmed with the reason ("Needs the standing of a town", "Not yet discovered: stone masonry"). A tap on a tile starts placing.

### Placing a building

- The sheet closes. A translucent copy of the building appears in the middle of the map. The player drags the map under it, or taps a spot to send it there.
- Each tile of its footprint is marked allowed or refused. One line of text says why not, or gives a warning ("This ground floods in most years").
- While placing, the flood lens for an ordinary good year (16 cubits) is shown faintly, so that the reach of the water is always in view.
- The bottom bar is replaced by the placing bar: cancel on the left, the name and cost in the middle, confirm on the right. Confirm is disabled, with the reason beside it, when the place is refused.
- After confirming, the same building stays in hand for another, until cancel. **Undo** removes the last one placed and gives back its cost, if no day has passed since.

### Painting fields, roads, dikes and canals

- One finger paints tiles; two fingers move and zoom the map. A **Move** switch on the placing bar turns one-finger painting off for moving the map with one finger.
- Painted tiles are marked allowed or refused as they are added. The bar shows how many tiles and what they will cost in days of work. **Undo** takes back the last stroke. Confirm applies them all; cancel drops them.
- Clear removes fields, roads and plans by painting over them, and asks before removing a finished dike or canal.

### Looking at things

- A tap on a building opens its card as a sheet: name and level, a status line, the lines of detail from its view, the one thing that would help most, how many hands it has of how many it wants, and buttons: pause work, demolish (asks first), and a link where it helps (a dock to the trade panel, a school to knowledge, a great work to its stages).
- A home's card lists the needs of its present level and of the next, each met or not, with where to get what is missing.
- A tap on open ground opens a small card: what the ground is, at what flood height it goes under water, how moist it is, and what is growing.
- The card closes with its close button, a tap on the map, or the back button.

### Panels

Each is a sheet with a title and a close button.

| Panel | Holds |
|---|---|
| Calendar and river | The year as a ring; today's river level and the forecast; the last five floods with their heights; the last flood report |
| Labour | Workers today by category: wanted, given, short; free hands; the five priorities with up and down buttons; the call-up choice for great works with its cost in words |
| Stores | Food, goods and heavy materials: each good with its amount and how it is changing; store room used and free; days of food |
| Ma'at | The value, the target it is moving towards, and each part with its share in plain words; the festival button with its cost |
| Knowledge | Points and points a day; what the scribes can run and what they are asked to run; the discoveries of this mission with cost, effect, and a button to learn |
| Trade | Partners at the dock with what they buy and sell and when they next call; standing orders with steppers; expeditions with what they need and bring |
| Goals | Goals and mastery goals with progress; open requests with a button to hand over the goods |
| Log | The last events, newest first |

### Things that interrupt

- A **decision card** stops the clock: a title, two or three sentences, and two or three buttons, each saying what it costs and gives. An option the settlement cannot pay for is dimmed with the reason.
- The **flood report** comes once a year when the water has gone: the height, fields watered and left dry, damage, and a button to see it on the map.
- A **tutorial card** sits above the bottom bar: one or two sentences, and either a Next button or the thing to do. It can point at a control with a ring. It never blocks the map.
- The game slows to normal speed when a card or an alert of the most serious kind appears, unless that setting is off.

### Showing what the core says

- Every sentence comes from the text tables through `tr(key, args)` (`src/content/text`). The core hands the interface keys with arguments, never English.
- **Alerts** are shown through `alertLine(alert)` from the core, then `tr(line.key, line.args)`: some alerts carry more than a count (the decline alert names the need most homes lack).
- **A lost mission** says why: `tr('log.lost.' + hud.lossReason)`. In the goals panel a goal with `failed` set is marked as failed, not as merely unfinished.
- A building card's advice line is a plain note when it only explains (for example "the stores hold enough fish for now"), and a warning only when the player should act.
- An `Error` thrown by `newGame` or `deserialize` carries a complete sentence for the player: show it as written.
- The labour panel says in one line that every kind of work first gets half of what it asks, and that the order decides who gets the rest.

## 4. Look of the interface

- Panels and bars are the colour of pale plaster with dark-umber text and thin umber rules; the active or chosen thing is marked in Egyptian blue; warnings in ochre; trouble in red ochre. All colours come from the art palette, exposed as CSS variables.
- Corners are slightly rounded (6 dp). Sheets have a short handle and a soft shadow. No gradients, no glass, no glow.
- Type: the system sans-serif for text and numbers; headings in bold, in ordinary letters. No fonts are bundled. (Small capitals were dropped on 25 December 2026: some system fonts hold only a few of them, and a word came out half in one form, half in the other.)
- Pictures of goods, buildings and tools are drawn by the art code (`drawIcon`) into small canvases and cached. Interface signs (pause, close, arrows, the menu) are simple shapes drawn in the same hand.

## 5. Files and owners

| Path | What | Package |
|---|---|---|
| `src/app/contract.ts` | Shared interfaces: session, settings, save slots, panels, screens, the audio engine | fixed |
| `src/app/session.ts`, `storage.ts`, `native.ts`, `settings.ts`, `progress.ts`, `selftest.ts` | The running game, saves, the bridge to Android, the self-test | app |
| `src/input/gestures.ts`, `placement.ts` | Touch gestures on the map; the placing and painting controller | app |
| `src/ui/App.tsx`, `theme.css`, `icons.tsx`, `hooks.ts`, `sheet.tsx` | The screen switch, the look, pictures, hooks, the sheet | play |
| `src/ui/game/*` | The play screen: map canvas, top strip, alerts, bottom bar, build sheet, placing bar, cards, lens menu, speed | play |
| `src/ui/panels/*` | The eight panels, the decision card, the flood report | panels |
| `src/ui/menus/*` | Title, missions, briefing, pause menu, save and load, settings, about, history card, end of mission, tutorial card | menus |
| `src/audio/*` | Generated music, river and bird sounds, interface sounds | audio |
| `src/bots/*` | A rule-following player for tests, balance and the self-test | bots |
| `src/content/missions/*`, `src/content/text/*` | The missions and all English text | content |

## 6. Checks

- Playwright runs the app at 360 by 740, 412 by 915 and 915 by 412 CSS pixels: start a mission, place a home by touch, paint fields, open every panel, save, reload, continue. No console errors. Screenshots are kept and looked at.
- An automatic check measures every button and control on each screen: none smaller than 48 by 48 CSS pixels, none overlapping, none outside the safe area.
- The self-test (`?selftest=1`) plays two years of the first mission inside the real app and writes `NILE_SELFTEST PASS` or `FAIL`; the Android emulator job waits for that line.
