# The panels

Notes on the sheets of the play screen: what each shows, how they are built, the marks the tests
use, where the work departs from the design documents, and what is asked of other packages.

## What is where

All of it is in `src/ui/panels/`. `index.ts` (not this package's) names the panels and their props;
every file here fills one of its names.

| File | What it shows |
| --- | --- |
| `CalendarPanel.tsx` | The year as a ring with the four parts of the year and a marker for today; the river's height today on a gauge of 0 to 22 cubits, with the forecast as a hatched stretch; the last five floods with the name of their height; the last flood report with a button to see it on the map; two quiet lines on the flood names and the forecast. |
| `LabourPanel.tsx` | Workers and free hands; the five kinds of work in order, each with what it wants, what it is given and what it is short of, and up and down buttons; the call-up choice with its cost in words. |
| `StoresPanel.tsx` | Days of food; for each of the three classes the store room as a bar and in words, and every good with its amount and its change over a month. |
| `MaatPanel.tsx` | Ma'at now and the number it is moving towards; every part with its amount and a sentence; the festival button with its cost and, when it cannot be held, why; a note on the word. |
| `KnowledgePanel.tsx` | Points and what is gained a day; discoveries with cost, effect and a Learn button, or the reason they cannot be learnt; what is known; what the scribes can keep against what is asked of them. |
| `TradePanel.tsx` | Credit with the traders; the standing orders in words; each partner with what it sells and buys and steppers for the orders; expeditions with needs, returns, a Send button or the reason. |
| `GoalsPanel.tsx` | Goals with a bar; open requests with days left, a hand-over button or the reason; mastery goals. |
| `LogPanel.tsx` | The last 60 events, newest first, each with its date. |
| `HistoryPanel.tsx` | History notes by subject (place, notes, buildings, goods, discoveries). |
| `BeastsPanel.tsx` | "Beasts and birds": a ruled line for every kind that lives in this valley and age (`src/life/beasts/valley.ts`), by where one comes upon it. A line is empty until the player has tapped one of the kind; then it has the name, and a tap on the name opens what is known of it and from which work. No count, no prize, and nothing that says what is missing. |
| `DecisionCard.tsx` | The story, the answers with their effects; an answer that cannot be paid is switched off and says why. It cannot be closed. |
| `FloodReport.tsx` | The height and its name, six figures, a line of advice, and two buttons: close, or close and see that height on the map. |
| `parts.tsx`, `panels.css` | What the panels share: `Section`, `Fact`, `Note`, `Told`, `Refusal`, `Stepper`, `Meter`, `GoodLabel`; the helpers `say`, `days`, `measures`, `listOf`, `send`. All class names begin with `p-`. |

The English is in `src/content/text/panels.en.ts` (keys `panel.*`), added to the tables in
`src/content/text/index.ts`.

## How they are built

- A panel reads the game only through `useView(session, select)` with a selector that is a plain
  function at the top of its file, and changes it only through `send(services, cmd)`, which sends
  the command and gives the sound and the tap of a refusal or a success.
- Every number stands under or beside a label. A button that would be refused is switched off and
  a `Refusal` beside it says why, in a sentence; nothing is refused silently.
- Buttons and steppers are 48 by 48 CSS pixels or more. Lists scroll inside the sheet: the sheet
  body is the only thing that scrolls.
- No flex `gap` is used (old WebViews): spacing is by margins and grid.
- Trade never shows the word "deben": prices read "worth 12 measures of grain", the treasury is
  "credit with the traders, in measures of grain". Nothing mentions the fertility of the soil.

## Marks for tests

| Mark | Where |
| --- | --- |
| `data-sheet="panel-<id>"`, `decision`, `flood-report` | The sheets (set by the play screen and by `Sheet`'s `name`). |
| `data-labour="<category>"`, `data-place="<n>"` | A row of the labour table; inside it `data-number="wanted\|given\|short"`, buttons `data-act="up"` and `"down"`. |
| `data-call-up="never\|akhet\|always"`, `data-call-up-cost` | The call-up choices and the line that says what the chosen one costs. |
| `data-food-days`, `data-store="<class>"`, `data-room="<class>"`, `data-good="<id>"` | Stores. |
| `data-maat-part="<id>"`, `data-act="festival"`, `data-festival-cost` | Ma'at. |
| `data-points`, `data-discovery="<id>"`, `data-act="learn"` | Knowledge. |
| `data-credit`, `data-order="<partner>:<good>:<mode>"`, `data-partner="<id>"`, `data-ware="<partner>:<good>:import\|export"`, `data-act="sell"`, `data-expedition="<id>"`, `data-act="send"` | Trade. |
| `data-act="less"`, `data-act="more"`, `.p-stepper-number` | Any stepper. |
| `data-goal="done\|failed\|open"`, `data-request="<id>"`, `data-request-state`, `data-act="hand-over"` | Goals. |
| `data-flood-year="<n>"`, `data-act="see-flood"` | Past floods and the way to the flood lens (calendar and flood report). |
| `data-flood-peak`, `data-act="close-report"` | Flood report. |
| `data-option="<n>"` | An answer on the decision card. |
| `data-refusal` | Every sentence that says why something cannot be done. |
| `data-subject="<id>"` | The subjects of the history panel. |
| `data-place="<place>"`, `data-beast="<kind>"` | The parts of the page of beasts and birds, and its written lines. Empty lines have no mark. |

## Decisions and departures

- **Flood history and the log are read from the state.** No view lists the past floods or the
  events, so `CalendarPanel` and `LogPanel` read `s.flood.history` and `s.events.log` in their selectors.
  They read only; a view would be better (see requests).
- **The call-up's ration figure is worked out in the panel**, from `K.rationsPerWorksDay` and the
  hands on the works today, because no view carries it. The festival's and the all-year call-up's
  numbers also come from `K`.
- **A new selling order keeps what is in store now** (rounded down to ten), so that switching
  selling on never empties the granary at the next visit; the stepper then lowers the level.
  Steppers move by ten.
- **A buying order of nothing is no order**: stepping down to 0 sends mode `none`.
- **Flood height names**: under 12 cubits is the low band, 12 to 16 a name for each whole cubit, 17 and over the
  high band; the names themselves come from the core's text. The two notes `note.floodNames` and
  `note.forecast` are shown as written, under "About these words".
- **A neutral effect has a small ring, not a dash**, on the decision card and among the parts of
  ma'at: a dash reads as "less".
- **The decision card says which purse falls short**: the stores, or the credit with the traders,
  told apart by which cost line the core marks.
- **In portrait the decision card may take up to 82 per cent of the height** (other sheets 62), so
  that three answers and their reasons show without scrolling on a 360 by 740 screen.
- **`HistoryPanel` is not opened by anything yet.** The pause menu has its own history sheet. The
  panel is kept because `index.ts` names it.
- **`standin.tsx` is gone**: every name it filled has its own file now.

## Screenshots

`node scripts/dev/shot-panels.mjs` starts Vite on port 5189 (and stops it), starts the first
mission, plays six years with the steward bot (or, if the bot cannot be loaded, a plain keeper in
the script), adds what the panels must show (a dock, two orders, knowledge, a request, a card) and
writes PNGs to `test-results/panels/` at 360x740, 412x915 and 915x412 (labour, trade and the card).
Options: `--size small|portrait|landscape|long`, `--only <shot>`, `--years <n>`. `long` is a very
tall screen with the picture cut to the sheet, for reading a whole panel at once.

For the last picture (expeditions with their Send buttons) the script renames a spare building an
expedition office in its throwaway game, because the office needs the rank of town, which six
years do not always bring.

Note that another engineer's Playwright run empties `test-results/`; run the script again if the
pictures are gone.

## Tests

`tests/e2e/panels.spec.ts`: every panel opens from its chip or the More menu and closes (close
button and back button); a kind of work moves and the table and the game follow; a discovery is
learnt when affordable and refused with a reason when not; a standing order is set, shown, changed
and removed; a decision holds the clock, dims what cannot be paid, and the clock runs on after the
answer; the flood report leads to the flood lens at that height; every control of every panel, the
card and the report is at least 48 by 48 at 360x740 and 915x412, stays on the screen, and nothing
is wider than its sheet. The tests set the game up through the page's hooks (`?hooks=1`) and do
what they are about with a finger.

## Asked of other packages

- **Core views**: a view of the past floods (year, peak, band) and of the log, so the panels need
  not read the state; the rations a call-up costs a day in `labourView`; why a partner is closed
  (no dock, dock not staffed, boats not known) in `tradeView`; the risk of an expedition, if it has
  one, in words.
- **Core**: `checkCommand` for an expedition answers `busy` both when it is already away and when
  too few workers are free; two reasons would let the panel say which without guessing.
- **Play screen**: `play.standin.*` in `src/ui/game/text.ts` and `.raw-view` in `theme.css` are
  left over from the stand-in panels and can go. The More menu or the pause menu could open
  `PANELS.history`, or the panel can be dropped from `index.ts` if the pause menu's sheet is the
  one to keep.
- **Bots**: at the time of writing `src/bots` does not type-check (`streetAt`, `streetTiles`
  missing from `survey.ts`) and `tests/unit/input/placement.test.ts` still names the removed
  discovery `basinIrrigation`. The screenshot script falls back to its own keeper when the steward
  cannot be loaded.

## Known limits

- In landscape the side sheet is short (412 pixels high less the head), so only the first part of
  a panel shows before scrolling.
- The trend of a good is the core's figure for a month; a good that moves by less than one a month
  reads "steady".
- With no expedition office the expedition cards show needs and returns and one plain line, and no
  buttons.

## After the first integration package (24 December 2026)

See `integration.md`. What changed in the panels:

- **The core now has the views asked for above**, and the panels read them: `floodRecord` (calendar),
  `logView` (log), `labourView().callUpCost` (labour), `tradeView().partners[].closed` and `.needs`
  (trade), and `busyWith` on an expedition that is refused as `busy` (already away, or too few free
  workers). The risk of an expedition in words was not added: the core has no such figure.
- **History notes** are shown where the thing is: under each discovery (`[data-history-note]`), on
  the calendar panel (the names of the floods and the forecast), and under a good of the stores
  panel, where a tap on the good's name (`[data-act="good-history"]`) unfolds it. A note that opens
  is brought into view.
- **One history sheet.** `HistoryPanel` draws the mission's history card of `src/ui/menus`; the
  register keeps its entry so that `openPanel('history')` still works.
- **Screenshots.** `shot-panels.mjs` takes the port as a bare number or `--port` and the folder as
  `--out`, starts the development mission by its id, plays three years unless told otherwise, and
  takes a picture with the first history note open ("-note") for the panels that have one.