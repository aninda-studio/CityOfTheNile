# Core, town: notes

Labour (`labour.ts`), fields (`farming.ts`), stores and production (`economy.ts`), building work
(`construction.ts`) and homes (`housing.ts`), written against sections 5.4, 5.5, 5.6, 5.7 and 5.9 of
the technical design, 24 December 2026. Each file exports one daily step, `updateX(s, ctx)`, called in
the order of section 4.

## What other files can call

| For | Call |
|---|---|
| `sim.ts`, day step | `labour.updateLabour`, `farming.updateFarming`, `economy.updateProduction`, `construction.updateConstruction`, `housing.updateHousing` |
| `sim.ts`, new year | `farming.newYearFarming(s)` clears the stubble (the farming step also does it on day-of-year 0, so calling it is optional) |
| `sim.ts`, new game | `economy.storeCapacity(s, ctx)` gives `s.capacity` before the first day; `state.makeBuilding` already gives a site `paid: false` |
| Labour panel | `s.labour`; `farming.fieldDemand(s)` for `farmDemand`; `farming.fieldCounts(s)`; `labour.servingOrder(s)`, `worksCalledUp(s)`, `workersToday(s)` |
| Stock panel | `economy.monthlyChange(s, good)` for `perMonth`; `storeUsed`, `storeRoom`, `storeCapacity` |
| Building card | `labour.workplaceDemand(s, b, def)` (0 tells why nobody is there); `economy.underWater(map, b)`, `inputsInStore(s, inputs)`; `b.eff`, `b.buf`; `economy.DATE_GROVE_BEARS` against `b.timer` |
| Building card of a site | `construction.siteCrew`, `siteCanProceed`, `siteWaitsForMaterials`, `needsRepair` |
| Building card of a home | `housing.needMet(b, need)`, `needsMask(needs)`, `homeCapacity(ctx, b)`, `maxHomeLevel(ctx)`, `declinePatience(s)`, `foodKinds(s)`; `b.needDays` |
| Tile card | `farming.isSowable(map, tile, doy)`, `yieldIfSown(map, tile)`, `sowWorkOf(s)` |
| `commands.ts` warnings | `construction.siteWaitsForMaterials` (`noMaterials`), `construction.earthCrew(map)`, `plannedTiles(map)` |
| Anyone using tools | `economy.workWithTools(s, hands)`: the gain for one body of workers, wearing the tools as it goes |

## Names kept in the state

- `s.acc`: `farm` (labour-days left over in the fields), `earth` (part of a tenth of a labour-day of
  digging), `sitesWaiting` (sites that waited for materials today), `homelessDays` (days in a row with
  somebody homeless), `harvestLostYear` (year a lost harvest was last logged), and for every good
  `was.<good>` and `flow.<good>` (yesterday's stock and the running monthly change).
- `Building.timer` on a date grove: days since it was finished.
- `Building.buf` is the share of today's wanted cycles that was done (5.6), not a carried fraction as
  its comment in `types.ts` says.

## Log keys that need text

`log.harvestLost` (n: units left to rot for want of room; once a year), `log.hungerLeaving` (n: people
who left on the first day of leaving), `log.homelessLeft` (n).

## Additions to shared files

- `tests/unit/core/helpers.ts`: `townDay(l)` and `townDays(l, days)` (flood, reach, labour, fields,
  production, building, homes, in that order), with the imports they need. Nothing else was touched.
- `state.ts`, `types.ts`, `constants.ts`: no change.

## Decisions where the design was unclear

### Labour (5.4)

- **"Inputs not in store"** means some input is at nought. Any amount, however small, keeps the place
  staffed for the day it takes to use it up. The rule is applied to every workplace with inputs:
  bakery, weaver, papyrus maker, coppersmith, goldsmith, and also scribes, school and temple.
- **A site asks for a crew only if it can be worked on today**: switched on, out of the water, and paid
  for or payable from the stores. A site waiting for materials would otherwise hold builders idle.
- **"2 for each damaged building"** counts buildings the builders can mend today (see repair below).
- `staff` on a site is its share of the builders' crew; on a great work, its share of the works' hands
  (`monuments.ts` writes the same figure later in the day). Both are for display: the builders work as
  one body.
- A switched-off or ruined (`hp` 0) workplace asks for nobody. A finished building with no jobs
  (home, well, town centre, finished great work) is `active` without anyone.
- Ties in `priority` are served in the usual order (food, services, crafts, building, great works).
- Workers are counted from people living in homes; the homeless do not work.

### Fields (5.5)

- "Growing" tiles, for the hands they ask, are those sown or growing.
- A crop is 0 days old on the day it is sown; it shows at age 10 and ripens at age 150 (grain) or 120
  (flax); both took 105 days until 29 December 2026 (`missions.md`, 13). A crop that ripens today can be
  cut today.
- **Waste.** `cropYield` is a whole number of tenths, so three parts in a hundred cannot be taken
  exactly. The whole part of the loss is taken and the fraction is spread over the days (a different
  day for each tile). A crop that has wasted to nothing becomes stubble without counting as harvested.
- **Harvest before sowing** is strict: while ripe tiles wait, what is left of the day is carried for
  them and not spent on sowing.
- The carry is capped at one harvest tile's work (4 labour-days).
- **Stubble can be sown again** in the same year if the ground is still damp and it is not after day
  200, as the design's definition of "sowable" says. With an ordinary flood the first crop ripens
  after day 200, so this happens only on ground sown unusually early. (No longer so: a field bears one
  crop a year. The last day for sowing is 180 since 29 December 2026.)
- The store distance of a harvest is read at the field tile itself.
- The harvest statistic counts units that reached the stores, grain and flax together.
- Fallow recovery applies to every bare soil tile, field or not: one point every 50 days below 40.
- A standing crop on a tile under water is cleared by the farming step too, in case water came by a
  way the flood step did not see. A crop stage left on a tile whose field mark was erased is cleared.

### Stores and production (5.6)

- Order within the step: flows, capacity, spoilage, waste of the excess, then the workplaces in
  building order. A later workplace can use what an earlier one made the same day.
- "Food" for the granary discovery is the food store class, so bread and beer keep longer too.
- The excess of an overfull class is shared between its goods in proportion to their amounts.
- **Room for outputs** is judged by class of store after counting the inputs the same cycle takes out
  of that class (a weaver in a full storehouse still works: 3 flax out, 2 linen in).
- The five extra days use Shemu's seasonal multiplier.
- Trees are counted within 5 tiles of the footprint in both axes. They are not used up.
- A date grove's `timer` counts days since it was finished, staffed or not, and it bears from day 730.
- A quarry on granite gives granite only (1 a day at efficiency 1).
- The potter's wheel and brick moulds multiply what a cycle yields, not the efficiency shown.
- Tools are worn only at a workplace that has work to do with them today.
- `perMonth` is a running figure: each day the old value loses a thirtieth and the day's change is
  added. For a steady rise or fall it equals the change over 30 days; it needs two `acc` entries a
  good instead of thirty.

### Building (5.7)

- Materials are taken when a site's turn comes in building order, builders or no builders, so stores
  set aside for an earlier site are not spent on a later one. A site in water or switched off is
  neither paid for nor worked on.
- There is no limit on the labour one site can take in a day; the day is spent down the list.
- Repair with too few bricks uses the bricks there are, then goes on at half speed.
- Earthworks are counted in tenths of a labour-day, as `planWork` is; the fraction of a tenth is
  carried. Labour left after the last planned tile is not carried.
- A finished dike or canal replaces whatever feature was on the tile and removes a field mark there.
- Earthworks do not wait for water (the design says so only of sites).
- A breached dike is planned again by `flood.ts` when it breaks; the building step does the same for
  any breached dike it finds without a plan, so neither depends on the other.

### Homes (5.9)

- **Fed** means the home got its whole day's food. Homes are served in building order, so in a
  shortage the newest homes go without first. An empty home counts as fed when there is food it could
  draw; that is what makes it a place newcomers can take.
- **A good "in store"** for pottery, linen, rations and fine goods is any amount above nought. Goods
  are used only by lived-in homes of a rank that needs them, and only through a market. Fine goods
  are taken from jewellery first, then incense.
- **The counter** (`needDays`) falls by one on a day a present need fails, rises by one on a day all
  the next rank's needs are met, and otherwise moves one step back towards nought. One good or bad
  day therefore does not wipe out a long run. A home that has waited its 20 days but lacks the
  materials stays ready and improves on the day they arrive.
- A person lost by a hut without water or food becomes homeless, and so can move to a home that is
  served; people leaving for hunger leave the settlement, from the newest homes first.
- **Hunger** is judged on the food in store before the day's meal, and only while somebody lives there.
- **Homeless people** share one count of days. They take free places every day without the checks
  that newcomers face, and leave together after 10 days in a row with anybody homeless.
- Newcomers who find no free place are not kept waiting: only the fraction of a person is carried.
- The number of people in the arrival rate is those in homes after the homeless have moved in.

## Departures from the design, and why

1. **Homeless people eat.** They draw any food in store, in equal parts. `foodDays` (already in
   `economy.ts`, and read by ma'at and the goals) counts them, and people who ate nothing for ten days
   while the granary was full would be odd. 5.9 mentions only homes.
2. **`b.eff` is capped at 1.5** as stored, because `types.ts` gives that as its range and the interface
   draws it on that scale. Production uses the uncapped value (a date grove in Shemu works at 2.8).
3. **Great works are mended at any stage.** 5.7 says "finished buildings"; a pyramid is unfinished for
   years and would stay damaged, and the ma'at penalty with it. Ordinary sites are mended once
   finished, as designed.
4. **Import cycles.** `economy.ts` calls `maat.productivity` and `knowledge.adminFactor`, and those
   modules (through `events.ts`) import `economy.ts` for the stock helpers. The cycle is between
   functions only (nothing runs at import time), which ES modules allow. For the same reason
   `economy.underWater` repeats `flood.footprintWet`: `flood.ts` imports `construction.ts`.
5. **`housing.ts` imports `NEED_ORDER` from `src/content/houses.ts`**, the only import of a content
   file in the core, because `Building.needsMet` is defined as a bitmask over it.

## Numbers that live in the code, not in `constants.ts`

All come from the technical design. `farming.ts`: last sowing day 180 (it was 200), shoots at 10 days, work spread
over 15 days, fallow limit 40, three harvest effects a day, full yield at moisture 80.
`economy.ts`: 2% waste of the excess, granary design 1.25 and half spoilage, eight trees within five
tiles, date grove 730 days, hunters 1.2, 150 and 0.2, discovery boost 1.5, 30-day flow.
`construction.ts`: 2 builders a repair, 60 diggers at most, half speed without bricks.
`housing.ts`: a person every 3 days, ma'at 60 as the plain arrival rate.

## Things I would look at again

| Subject | Now | Remark |
|---|---|---|
| Service places without supplies | Scribes, school and temple ask for nobody while their input is at nought, so they stop being `active` | With supply a little below use they work every other day, and the reach fields are rebuilt each time a school or temple starts or stops. If that proves costly or looks odd, let places with no outputs keep their staff and let `buf` alone carry the shortage. |
| Granary-only homes | Eat grain and nothing else | A village with a full store of fish and no market within reach goes hungry. True to 5.9, but the building card must say so plainly. |
| Fish and grain share the granaries | One food class | A good fishing year can fill the granaries and leave no room for the harvest (seen in a three-year trial of a village of 36). The alert for full stores appears; a first mission may want more room. |
| Sites in water | Wait, flood-proof kinds too | A fishery or dock placed on the bank in Akhet does not start until the water leaves. Literal 5.7; flood-proof sites could be let through. |
| Young date groves | Ask for 2 hands for two years and give nothing | As designed; it is the price of planting. |
| Farm carry | Up to 4 labour-days kept without limit of time | A day's leftover from sowing can cut one tile months later with no hands. Harmless. |
| Earthworks under water | Proceed | A breached dike is rebuilt while the river still stands over it and breaks again. A wait for dry ground would save labour. |
| Timings on the development machine | labour 0.09 ms, fields 0.09, production 0.09, building 0.04, homes 0.28 | 96 by 128 map, 400 buildings (267 homes, 1,064 people), 1,846 field tiles, under Vitest. Loops over the whole map keep their arrays and tile codes in local constants; under Vitest an imported constant read per tile costs several times more than the work itself. |

## Requests

- **`sim.ts`:** the five steps in the order of section 4. New-year work: after writing the year's
  record, reset `stats.harvestThisYear`, `fieldsHarvestedThisYear` and `hungerDaysThisYear`. New
  game: set `s.capacity = storeCapacity(s, ctx)` once the town centre stands, keep `s.people` equal to
  the people put into homes, and run `updateLabour` once so that the first screen shows staff.
- **`commands.ts`:** a painted dike or canal needs `plan` and `planWork = K.dikeWork * 10` (or
  `canalWork`); erasing a field mark should also clear `cropStage`, `cropAge` and `cropYield`;
  `demolish` should refund only when `b.paid`. The `noWorkers` warning can compare
  `labour.free` with the jobs or `siteCrew` of what is being placed.
- **`selectors.ts`:** see the table at the top. `LabourView.farmDemand` is `fieldDemand(s)`;
  `StockView.perMonth` is `monthlyChange(s, good)`.
- **Text tables:** the three log keys above.
- **`types.ts`:** the comment on `Building.buf` should read "share of today's wanted cycles that was
  done (1 if none was wanted)".
- **`monuments.ts`:** its private `toolsFactor` is the same rule as `economy.workWithTools`; one could
  call the other.
- **Design document:** 5.9 should say whether the homeless eat; 5.7 whether great works under way are
  mended and whether flood-proof sites wait for the water; 5.4 whether a site without materials asks
  for a crew.

## Tests

`tests/unit/core/c1-labour.test.ts`, `c1-fields.test.ts`, `c1-production.test.ts` (stores included),
`c1-construction.test.ts` and `c1-homes.test.ts`, on small hand-made maps with the real flood and
reach code (no stand-ins). `c1-homes.test.ts` ends with the property test: 30 random towns (plots,
fields, planned dikes, stocks, priorities, call-up, flood height, start day, ma'at, a stoppage,
discoveries, difficulty) run for 200 days each, checking every day that no stock, head count, staff
number, progress or condition is negative, out of range or not a number, that `s.people` equals the
people in homes and that no more hands are given out than there are workers.
