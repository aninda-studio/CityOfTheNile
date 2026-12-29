# Core, play: notes

Commands (`commands.ts`), the day step and the new game (`sim.ts`), saving (`save.ts`), the views the
interface reads (`selectors.ts`), the public surface (`index.ts`) and the English text for the land,
the town and play (`src/content/text/core-land.en.ts`), written against sections 4, 5.15, 5.16 and
5.17 of the technical design, 24 December 2026.

## What other files can call

| For | Call |
|---|---|
| A new game | `newGame(content, missionId, difficulty, seed?)` gives `{ state, ctx }`. It throws a plain `Error` for an unknown mission or a map with no place to settle |
| A day | `stepDay(state, ctx)`. It does not clear `state.fx`; the app clears it after reading. It keeps only the newest 64 |
| A command | `applyCommand(s, ctx, cmd)` and `checkCommand(s, ctx, cmd)` return `{ ok, why }`. The check changes nothing and gives the same verdict as the deed |
| A placement ghost | `checkPlacement(s, ctx, type, x, y)` gives `ok`, `why`, one flag per footprint tile (row by row) and the warnings |
| A paint drag | `checkPaint(s, ctx, tool, tiles)` gives one flag per tile, the count that would be painted and the labour-days of digging |
| Saving | `serialize(s)` gives one line of text; `deserialize(text, content?)` gives the state back or throws an `Error` whose message can be shown to the player. Make the context for a loaded game with `makeContext(content, state)` |
| Views | `hudView`, `buildOptions`, `paintOptions`, `buildingView` (null for an unknown id), `tileView` (null off the map), `labourView`, `stockView`, and `dateView(day)` |
| Everything at once | `src/core/index.ts` exports all of the above, the seven views of `selectors2.ts`, the calendar helpers, `floodReachAt`, `floodHeights`, `riverLevel`, `makeContext`, `K`, `QC`, `SAVE_VERSION`, `DIFF_INDEX` and every type |

Other core files may also use `commands.buildingAllowed(s, ctx, type)`, `commands.paintToolAllowed`
and `commands.putBuilding(s, ctx, type, x, y)` (places a site with no checks at all).

## Decisions where the design left room

### Commands

- **Order of reasons for a placement.** Rules of the mission first (`notAllowed`, `needsDiscovery`,
  `needsRank`, `unique`), then the tiles (`offMap`, `terrain`, `occupied`, `underWater`, in that
  order, so a house on the river is on the wrong ground before it is under water), then what the
  building needs nearby (`needsWater`, `needsBank`, `tooFarFromWater`, `needsDeposit`, `needsTrees`).
- Coordinates that are not whole numbers are `offMap`.
- The town centre can never be placed by the player (`notAllowed`): it is not in the build order.
- A woodcutter does not count the trees it would stand on. A garden counts the river, a finished
  canal tile or a finished well within three tiles.
- **Warnings.** `floodRisk`: any footprint tile floods at or below the usual peak plus one spread, and
  the building is not flood-proof. `farFromStore`: a building that makes goods would stand more than
  twice `K.storeNear` steps from any store. `noMaterials`: the stores lack the cost today.
  `noWorkers`: the building has jobs and fewer free workers than jobs.
- **Paint.** Tiles are judged one by one; the command succeeds if at least one tile can be painted, and
  otherwise returns the reason for the first tile. A tile named twice is painted once.
  - Roads go on any land, through a grove (the trees are cleared) and over a field mark, but not
    over a building, a plan, a dike, a canal, stone or another road.
  - Fields go on bare soil only. Trees count as `occupied`: clearing a grove is not what the
    field tool is for.
  - Dikes and canals need basin irrigation (`needsDiscovery`) and go on soil, sand or marsh. A canal
    may be planned where a dike is planned (the plan changes). A breached dike may be planned again.
  - Erasing where there is nothing to erase returns `unknown`; there is no closer reason in `Why`.
    Trees and stone cannot be erased.
  - An empty list of tiles and a tile index outside the map are `offMap`.
- **Demolish.** Half the cost comes back only if the materials were ever taken (`b.paid`). The
  refund is added in full even when the stores are full, so that it cannot be lost by accident.
  Materials delivered to a great work in progress are not refunded. The town centre and a finished
  great work cannot be demolished (`notAllowed`).
- **Pause.** Homes and the town centre cannot be switched off (`notAllowed`). Switching off takes the
  workers away and takes a market, well or store out of the reach fields at once.
- **Priority** must name each of the five kinds of work once, otherwise `unknown`.

### The new game

- The first flood is run before anything is placed: the peak for year 1 is drawn, and the flood step
  is run for every day up to the starting day (day 95 unless the mission says otherwise). The game
  therefore opens on wet, silted land with the water going down, and nothing of the first flood can
  damage the first homes.
- The town centre stands on `findStartSite`. The first people are housed four to a hut in finished
  huts. Plots are scored by water in reach, safety from a flood of mean plus two spreads, and
  distance; each is joined to the centre by road. People who cannot be housed start homeless.

### The day step

Order as in section 4. At the first day of a year, before the flood step: the year's record is pushed
to `stats.years`, `yearsWithoutFamine` goes up by one or back to nought, the yearly counts are
cleared, then `newYearFlood` and `newYearTrade`. (The fields have no new year of their own any more.)

### Saving

- One line of JSON. The fifteen map layers are run-length packed (count 1 to 255, then the value;
  16-bit layers take two bytes for the value) and written as base64. The development mission's 64 by
  80 map saves to about 30,000 characters.
- Base64 is written out in `save.ts` rather than taken from the platform, so that the core runs the
  same in the browser, in Node and in a worker.
- `deserialize` takes the content tables as an optional second argument. With them it also refuses a
  save of a mission the game does not have.
- Refusals, all plain `Error`s: not a saved game; a different save format (the message names both
  numbers); a damaged map; an unknown mission.

### Views

- `buildOptions` lists the mission's buildings in the mission's order, then every other building
  except the town centre as `notAllowed`, so the interface can show what later missions bring.
- `buildingView` gives a few lines of state and at most **one** piece of advice: the first thing in
  the way, in the order a player can act on it (switched off, under water, strike, no input, no
  store room, no store in reach, far from store, no workers, tools, repair). For a home the order
  is water, food reach, food, market, kinds of food, goods, then the service building to place.
- `tileView.floodsAt` comes from `floodHeights` (null where the flood never reaches).
- The selectors build the reach cache only if it has never been built. They never change the state.

## Additions to shared files

| File | Addition |
|---|---|
| `src/core/constants.ts` | `K.floodPersistence: 0.4` (designer's ruling on the flood) |
| `src/core/views.ts` | `TileView.waterInReach: boolean`, so the tile card can say whether a home here would have water |
| `tests/unit/core/helpers.ts` | `Spot`, `findSpot`, `fieldsNearStores`, `villagePlayer` (a scripted villager used by the village, save, determinism tests) |

Nothing was renamed or removed. `state.ts` and `types.ts` are unchanged.

## Fault fixed in another file

`flood.ts`, `drawPeak`: the peak is now drawn with the persistence the designer's ruling asks for,
`mean + r * (last - mean) + spread * sqrt(1 - r * r) * normal()` with `r = K.floodPersistence`, so
that good and lean years come in runs. Scripted peaks still take precedence, the clamp is unchanged,
and year 1 has no year before it. The flood tests still pass (47 of 47).

## Numbers changed

None. The only new number is `K.floodPersistence = 0.4`, taken from the designer's ruling.

## What the village test showed

The scripted village on the development mission at standard difficulty reaches 76 people in year 1
and holds there for five years with no hungry day, 12 of 13 homes at rank 2, and 180 to 230 days of
food at each new year. (The thirteenth home is out of reach of a market; the script does not move
it.) Getting there needed care that a new player would not know to take:

1. **The brickyard is washed away every year.** It must stand beside the river or a marsh, which is
   always low ground; it is not flood-proof; and `K.floodDamagePerDay` (10) destroys a building in
   ten days under water. The script rebuilds it after each flood (five times in five years).
2. **Homes lose their water during the flood.** Water is drawn from tiles beside river terrain only,
   and flooded ground costs three times as much to cross. Homes with water in the dry months show
   "No water within reach" while the flood stands at their door. The script digs wells.
3. **Fish and grain share the granary.** A fishery left running fills the food store, the harvest
   has nowhere to go ("log.harvestLost"), grain runs out later in the year and the homes lose their
   second kind of food. The script switches the second fishery off above 250 fish.
4. **Building is fourth in the default order of work.** With 12 workers and the default order,
   nothing is built until the player moves building up. The script does that on the first day.
5. **Automatic home upgrades take the first 40 mud bricks** before the player has built a granary.
6. Homes eat their kinds of food in equal shares, so about 6 units of grain a person a year (about
   100 field tiles for 72 people) are needed to keep two kinds in store all year.

## Requests

- **`src/content/buildings.ts`:** give the brickyard `floodProof: true` (as the fishery and reed
  cutter have). It is not a number, so it was not mine to change.
- **`src/core/pathing.ts`, `seedOpenWater`:** count ground the flood is standing on
  (`map.water === 1`) as a source of water. I tried it; it works, but the reference model in
  `tests/unit/core/c1-reach.test.ts` (about line 481), which I do not own, encodes river terrain
  only, so I put `pathing.ts` back exactly as it was.
- **Designer:** consider building as the first or second priority by default, and either a separate
  share of the granary for grain or a cap on fish, so that the harvest is not lost to a full store.
- **App:** show the message of an `Error` from `deserialize` and `newGame` to the player as it is;
  each is written as a sentence.

## Tests

`c1-commands` (42), `c1-save` (11), `c1-determinism` (13, with the new game and the day step),
`c1-properties` (2, random players with fast-check), `c1-village` (29: the five-year village, the
views, and every text key), `c1-speed` (1). The speed test prints its figure: on a 96 by 128 map
with 301 buildings, 1,800 field tiles and 744 people the day step averaged about 1.3 ms over a year
(slowest day about 8 ms) on the machine that ran it; the limit in the test is 15 ms.
