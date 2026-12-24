# Core, land: notes

Map generation (`mapgen.ts`), the river and flood (`flood.ts`) and reach (`pathing.ts`), written against sections 5.1 to 5.3 of the technical design, 24 December 2026. No shared file (types, constants, rng, calendar, state, map) was changed.

## Decisions where the design was unclear

### Flood (5.1)

- **One walk per change of the map, not one fill per day.** `flood.ts` works out for every tile its "sill": the lowest river level at which water from the river can reach it. A tile is under water when its sill is below the day's level. A test compares this with a plain breadth-first fill on thousands of random maps; the answers are identical.
- **A dike is overtopped, then breached.** By the fill rule a tile is covered when its barrier is below the level, so water goes over a dike as soon as the river stands higher than its top. Wear starts when the level is at or above the top; after `ceil(100 / K.dikeBreachDamage)` = 3 days the dike is breached. A basin therefore "stays dry until the breach" only when the river stands exactly at the top; in the common case the breach means the dike holds nothing in later, lower floods until it is rebuilt.
- **A breach plans its own repair.** `flood.ts` sets `plan = Dike` and `planWork = K.dikeWork * 10` on a breached tile (5.7 says a breached dike is planned again automatically, without saying who does it).
- **The town centre and great works are never swept away.** Their condition stops at 20. The design says a building at 0 is destroyed, but the town centre cannot be demolished or rebuilt and nothing covers a game without one. This is a deliberate departure.
- Covered land of any terrain gets `wet = 100`; only soil gains silt. Ground beside a canal gains silt and moisture only while it is itself dry.
- `buildingsDamaged` counts a building once, when it first drops from full condition.
- A flooded store loses `K.floodStoreLoss` times its share of `s.capacity[class]`, which is the value the economy step left the day before. With no capacity recorded, nothing is lost.
- The forecast range sits off-centre by up to 0.8 of its half-width (hash of seed and year), is clamped to `floodMin`..`floodMax` without ever shutting out the true peak, and ends on the day of the peak.

### Reach (5.3)

- "The tiles around a footprint" are the tiles that share an edge with it (no corners), to match 4-neighbour moves.
- Only the `store` field is measured over the whole map. The others stop at their limit (`maxRadius * 2`); beyond it a tile reads 65535, which the comment on `SimCache.reach` already calls "out of reach".
- A dike tile, sound or breached, is never slowed by flood water; a breached dike costs as ground.
- Docks and ferries link the banks once finished, staffed or not. The first landing the search reaches opens all the others at once, which is exact because the cost is the same for every pair.
- Water sources are land tiles beside the river or beside a finished canal, whether or not the canal is running.
- Sources are buildings with `active` set. The labour step sets it after `ensureCache` in the day, so a new building serves from the day after it starts work.
- `ensureCache` does not maintain `cache.byId`; whoever adds or removes buildings does.

### Map generation (5.2)

- The valley's edges keep to the asked widths while the river wanders between them, so the banks are uneven. The river may stray by `meander * 0.55 * the narrower plain`. It starts exactly at `riverAt` on the south edge.
- A tile's band and height come from its distance to the bank along its own row.
- **The settlement's rise.** Every map gets one extra rise, not counted in `mounds`: about 8 by 9 tiles, 20.25 cubits at the rim and 21 at the core, its centre 5 tiles from the bank, near the middle of the map's length (a little south of the fork in a delta). It stands on the bank with the wider plain, unless the map is too narrow to show rock on that bank and the other bank has some.
- **`findStartSite(map)` returns a tile index**: the north-west tile of the 3 by 3 site, or -1 if the map has no such site of soil or sand. A site at 21 cubits or more within 6 tiles of the river is taken first, so that on generated maps the town centre is never flooded; otherwise the nearest site of 20 cubits or more; otherwise the highest.
- Reeds take at most a quarter of a bank's width, and at most 3 tiles.
- The first limestone outcrop is placed on the settlement's bank in the nearest row that has rock.
- `'lake'`: the basin is an ellipse west of the plain, up to 26 tiles wide; the first 2 tiles beyond the plain are the ridge. It needs at least 8 free tiles west of the plain (set `riverAt` to about 0.65 or more), otherwise the map has no basin.
- `'delta'`: the valley's edges move apart with the branches, so the rock may leave the map in the north.

## Numbers I would look at again

| Number | Now | Remark |
|---|---|---|
| Start site height against `K.floodMax` | 20 and 21 cubits | Ground at exactly 20 cubits floods when the peak is above 20. Either the design's "dry" should be 21 cubits or `floodMax` 20. |
| `K.dikeBreachDamage` | 34 | Three days from overtopping to breach. As the basin is already wet by then, the breach only costs repair. A dike that held for a few days against a slightly higher river would be more interesting. |
| `K.floodDamagePerDay` | 10 | A home at 12 cubits is lost after 10 days; an ordinary flood stands there for about 55. Clear, perhaps harsh on a first mission. |
| `K.wetDecay` | 0.45 | Soil stays sowable for about 111 days after the water leaves; ground at 12 cubits can be sown until about day 200, which is the sowing limit in 5.5. Good as it is. |
| Soil flooded on generated maps | 28% at 13 cubits, 75% at 16, 90% at 17, 97% at 19 | Mean of 30 seeds on a 96 by 128 map. Fits the design's low, good and high floods. |
| Timings on the development machine, 96 by 128 | flood step 0.6 ms; reach rebuild 2.1 ms with 200 buildings; map 2.5 ms | Reach is rebuilt on every day the water moves (about 100 days a year). If a phone needs more room in its 4 ms day, rebuild on those days only when a flooded tile lies within reach of a source. |

## Requests

- **`sim.ts` / the calendar step:** call `newYearFlood(s, ctx)` at day-of-year 0 before `updateFlood`. In `newGame`, set `s.flood.peak = drawPeak(s, ctx, 1)` and then call `updateFlood` for each day up to the start day.
- **`commands.ts`, `construction.ts`:** bump `map.rev` whenever a feature, plan, dike condition or footprint changes (a repaired dike included). The flood and the reach fields are both keyed on it. Breached dikes arrive already planned; do not plan them a second time.
- **`economy.ts`:** keep `s.capacity` current; store losses in a flood use it.
- **Text tables:** the flood logs `log.floodPeak` `{peak}`, `log.floodReport` `{peak, watered, dry}` and `log.floodDamage` `{damaged, lost, breached}`.
- **Design document:** 5.1 should say that water passes over a dike once the river is higher than its top, and that the town centre and great works are not destroyed by floods (or the content tables should mark them `floodProof`).
- **Mission authors:** leave at least 5 tiles of map beyond plain plus desert on the bank where the settlement starts, or there is no rock for limestone on that bank.
- **Everyone writing tests:** in the installed fast-check, `fc.assert` returns a promise. A failing property passes silently unless the test is `async` and awaits it.
