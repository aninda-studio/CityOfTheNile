# Designer's rulings after the research

24 December 2026. These rulings come from the research documents in `docs/research/egypt/` and override the earlier design text where they differ. Whoever integrates or balances the core applies the first section; mission authors apply the second.

## The flood (document 1, section "A yearly flood number")

- The yearly peak is drawn with **mean 15 cubits, standard deviation 1.4** (the long Cairo record) and a **correlation of 0.4 with the year before**, so that good and lean years come in runs. Formula: `peak = mean + r * (last - mean) + spread * sqrt(1 - r*r) * difficultySpread * normal()`, with `r = K.floodPersistence = 0.4` (a new constant), clamped as before. A mission's scripted peaks still take precedence. The forecast must still contain the true peak.
- Missions use `flood: { mean: 15, spread: 1.4 }` unless their story needs otherwise (the lean years).
- Pliny's scale names the bands, and the interface may quote it: 12 cubits famine, 13 hunger, 14 gladness, 15 freedom from worry, 16 delight; 18 the highest he knew. Text keys: `flood.band.12` to `flood.band.16`, `flood.band.high` (17 and over), `flood.band.low` (under 12).
- Consequence for the land: an ordinary year (15) should water most of the black land but leave the highest fields dry, so that canals earn their keep; a "delight" year (16) waters nearly all of it; 17 and over reaches the mounds and the foot of the low desert and damages what stands too low. Tune map heights to this, not the other way round.

## Missions

| Mission | Ruling |
|---|---|
| 1, farming village | Fish first, crops second: the first farming villages lived mainly on fish, with crops adding food that can be stored. No mud brick, no metal, no named gods; homes stay reed huts |
| 2, Nekhen | No writing and no named ruler yet. Well evidenced: the brewery, the oval ceremonial court, the leaders' cemetery |
| 3, White Walls | The founding of Memphis rests on later tradition: tell it as tradition. Date from the research (it suggests c. 3100 BC) |
| 4, Saqqara | The Step Pyramid grew in stages from a mastaba. Imhotep is credited with it; that he designed it is not proven |
| 5, Giza | Dated c. 2570 BC, inside Khufu's reign. No Sphinx, no later pyramids. The workers' town is inferred from the later one |
| 6, lean years | Poor floods are one strain among several; the loosening of central rule is the story. The town stands on its own granaries |
| 7, Faiyum | Set under Senusret II, c. 1880 BC, with the planned town Hetep-Senusret (Lahun). Egyptian names, not the later Greek ones. Dikes, sluices and the area gained are game design |
| 8, Waset | No shaduf (first shown c. 1346 to 1334 BC) and none of the later temples. Goals follow the record: the terraced temple, then the obelisks |

The shaduf is therefore offered in free building only.

## Things no mission shows

Horses and chariots before c. 1550 BC; camels; coins; iron tools; wheeled carts for haulage; slaves building monuments; the pulley; glass before the New Kingdom; bronze as the everyday metal before the Middle Kingdom.

## Rule changes for the core

24 December 2026. The engineers' whole-game tests showed traps a new player would fall into. The integrator fixed several (see `core-integration.md`); the designer accepts those and adds the rest. The technical design now states every rule below; the code follows the design.

Accepted as the integrator built them:

- **Workers are shared in two rounds (5.4):** every kind of work first gets up to half of what it asks, in the order of work; then the rest in the same order. Services are staffed whole, oldest first. The fields call on at most half the workers. The default order is services, food, building, crafts, great works.
- **A workplace with nowhere to put its work asks for no hands (5.4).**
- **Each made food (fish, vegetables, meat, dates, bread and beer) may fill at most a quarter of the food stores (5.6).**
- **Flood water at the door is water (5.3).**
- **What stands by the water or the marsh withstands the flood (5.1).**
- **Standing of a town needs 200 prestige, not 300.**
- **Accepted from the land engineer (5.1):** water passes over a dike once the river is higher than its top, and an overtopped dike is damaged and must be rebuilt; the town centre and great works are never destroyed by water (their condition stops at 20).

Still to make:

1. **Homes eat what the stores hold (5.9).** A working granary, the town centre or a working market in reach gives a home every food in store, not grain alone. The market is still needed for the second and third food as a *need* of better homes, and for household goods. Reason: the first farming villages lived mainly on fish (research document 2), and a village whose stores are full of fish must not go hungry.
2. **People eat in proportion to what is in store (5.9),** not equal shares of each food. Reason: with equal shares the scarcest food ran out first, homes fell back a rank while the stores were full, and a third of their people were turned out at once.
3. **Grain always has room for a quarter (5.6).** Besides the quarter each, the made foods together may fill at most three quarters of the food stores (`K.madeFoodTotalMax = 0.75`).
4. **Sites before home improvements (5.9).** A home improves only if no unpaid site is waiting for a material that the improvement costs. Reason: homes spent the first forty mud bricks before a granary could be built.
5. **An idle great work asks for nobody (5.8).** A great work that can neither haul (nothing it lacks is in store) nor build (the delivered materials are used up) asks for no hands and eats no rations that day; its card says what it waits for.
6. **A failed main goal ends the mission (5.14):** a fourth way of losing, reason `goal`, with its own sentence. `GoalView` gains `failed: boolean`, and the heads-up view carries the reason for a loss (`lossReason`), so that the end screen can say why.
7. **A warning before homes fall back (5.9):** a new alert, `decline`, while any home has lacked a need of its rank for more than a third of the time it takes to fall; it names the need most homes lack. People turned out of a home wait 30 days for a place (`K.homelessLeaveDays`, was 10) before they leave.
8. **The gods' share of ma'at (5.10)** averages over temples that are switched on, not over all finished temples.
9. **The table says what the rule does (content):** `floodProof: true` on every building whose placing rule demands the bank or the marsh; a flood-proof site is built in any water (5.7).

## For mission authors (from the integrator's town of twelve years)

- A dry strip six tiles wide holds a town of about 250 people and no more. A mission that asks for more needs wider dry ground, a second bank with a ferry, or mounds.
- A mastaba needs limestone, which needs a quarry, the discovery of stone masonry and copper tools. Without a school that took four years. A mission that asks for an early great work must grant the discovery or stock the stone.
- A player who builds only homes loses the settlement within half a year. The first mission must lead the player to food and water before anything else.
- Leave at least five tiles of map beyond the plain and the desert on the settlement's bank, or there is no rock for stone there.

## Still open, for the art and the renderer

Docks, ferries, the fishery and the nilometer should face the river (a `waterSide` field). Smoke and pennants should move. The copper icon shows an oxhide ingot, a New Kingdom form, and should become a plain bun-shaped ingot.
