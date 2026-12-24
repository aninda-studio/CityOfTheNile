# Civilization of the Nile: game design

Version 0.4, 24 December 2026. This is the working design. Where it states history, the research documents in `docs/research/` are the authority. Changes made after the research are listed in `docs/design/notes/designer-rulings.md`.

## 1. The game in one paragraph

You guide a settlement beside the Nile from a handful of reed huts to a city that raises a monument. The river sets the rhythm: every year it floods, renews the fields and threatens whatever was built too low. You place homes, fields, workshops and storehouses across the valley's bands of land, decide how the people's labour is shared between food and great works, keep enough grain to survive a poor flood, and keep the community in balance, which the Egyptians called *ma'at* (truth, order and right conduct). It is a single-player city-builder for Android phones, played offline, free, with no adverts, no purchases and no data collection.

## 2. Who it is for

- People who like city-builders and history and want a proper one on a phone, playable in short sittings.
- Play sessions of 5 to 20 minutes; a mission takes 20 to 50 minutes in total and can be left at any moment.
- No earlier knowledge of the genre or of Egypt is assumed.

## 3. Design pillars

1. **The river is the clock.** One game year has three seasons: *Akhet* (flood), *Peret* (growing) and *Shemu* (harvest). Each season changes what the land and the people can do.
2. **Land in bands.** From the river outward: water, marsh, black land (fertile and flooded), low desert (dry and safe), high desert (stone and tombs). Where you build matters more than how much you build.
3. **People, not walkers.** Households look after themselves if what they need is within walking reach. There are no roaming service walkers to herd and no road-block puzzles.
4. **Labour follows the seasons.** When the fields are under water the farmers are free, and that is when dikes, canals and monuments get built.
5. **Ma'at, not money.** There is no coinage. Grain and rations pay for work; balance in the community decides whether people come, stay and work well.
6. **Honest history.** Every mission is a real place and time. A card says what is known, what is uncertain and what we changed to make a game.
7. **Made for a phone.** Large touch targets, placement that never hides under a finger, both portrait and landscape, pause at any time, automatic saving.

### What the game will not do

- No timers that sell time, no energy systems, no adverts, no online account.
- No combat system in version 1. Frontiers and raids appear as supply and security problems, not battles.
- No copying of another game's layout, names, art or missions. Genre conventions (grid placement, housing ranks, production chains) are used in our own form.
- No myths presented as fact: no slave-built pyramids, no curses, no camels in the Old Kingdom.

## 4. The year

A year has 365 days, as in the Egyptian civil calendar: three seasons of four 30-day months, then five extra days.

| Season | Days of the year | The river | The fields | The people |
|---|---|---|---|---|
| Akhet (flood) | 1 to 120 | Rises for about 55 days, stands, then falls | Under water; silt renews fertility | Farmers are free for public works |
| Peret (growing) | 121 to 240 | Low | Sow while the soil is damp; crops grow | Sowing needs many hands early on |
| Shemu (harvest) | 241 to 360 | Lowest | Harvest, then fallow | Harvest needs the most hands of the year |
| The five days | 361 to 365 | Starting to stir | Fallow | A festival if you can afford one |

At normal speed a day lasts 0.8 seconds, so a year takes about five minutes. Speeds are pause, normal, fast (3 times) and very fast (8 times). The game slows itself to normal when something needs a decision; this can be switched off.

### The flood

- Each year the flood reaches a peak height measured in cubits (one royal cubit is about 52 cm). The game's average is 15 cubits, with most years between 13 and 17. How much the heights vary from year to year, and the way good and lean years come in runs, follow the long record of the Cairo nilometer; the average itself is the game's choice, set so that the scale of the Roman writer Pliny the Elder reads naturally: 12 cubits meant famine, 13 hunger, 14 gladness, 15 freedom from worry, 16 delight (research document 1).
- Every tile of land has a height. Water spreads from the river across any ground lower than the day's river level, so a higher flood reaches further inland. This is a real spreading calculation, not a fixed zone: a dike blocks it, a canal carries it.
- **Low flood** (13 cubits or less): only the lowest fields are watered; the harvest is small.
- **Ordinary flood** (14 to 15): most of the black land is renewed; the highest fields stay dry unless a canal reaches them.
- **Full flood** (16): nearly all the black land is renewed.
- **High flood** (17 or more): water reaches the mounds and the foot of the low desert; mud-brick homes and stores standing too low are damaged.
- A **nilometer** (a stepped gauge for reading the river) gives a forecast before the flood: at first a wide range, narrowing as the river rises. Better record-keeping narrows it sooner.
- **Dikes** hold water out of, or inside, an area. **Canals** carry flood water to land the river would not reach on its own. Both take many labour-days to dig and are best built during Akhet.

The river does not respond to prayers or to ma'at. The Egyptians believed it did; a history card says so.

## 5. The land

| Band | What it is | Good for | Risk |
|---|---|---|---|
| River | Open water | Fishing, boats, docks, ferries | None |
| Marsh | Reed beds at the water's edge | Reeds and papyrus, fowl, fishing | Floods every year |
| Black land | Fertile silt plain, lower near the river | Grain and flax fields, gardens, pasture | Floods in most years |
| Mounds | Low rises inside the plain | Early villages, granaries near the fields | Flood only in very high years |
| Low desert | Dry sand above the plain | Homes, workshops, stores, cemeteries | Needs wells; far from the fields |
| High desert | Rock and cliffs | Quarries, rock tombs, mines | Nothing grows; long hauls |

Fertility belongs to each field tile. A crop uses some of it and a good flood restores it, so fields the water did not reach get poorer.

## 6. People, homes and needs

- Homes are placed as 2 by 2 plots. People arrive by river when there is room, food in store and reasonable ma'at. They leave when hungry or homeless.
- About half of the people are available as workers.
- A household draws its food from the settlement's stores if a working granary, the town centre or a **market** is within walking reach, and eats the foods in store in proportion to how much of each there is. Household goods, and the second and third kinds of food that better homes ask for, come through a market. It needs water within reach: the river, a canal, a well, or the flood itself while it stands.
- When a home's needs for the next rank have been met for 20 days it improves itself; if the needs of its present rank fail for 30 days it declines.

| Rank | Home | Holds | Needs, in addition to the rank below |
|---|---|---|---|
| 1 | Reed hut | 4 | Water, any food |
| 2 | Mud-brick house | 6 | Mud bricks to build, pottery, two kinds of food |
| 3 | Town house | 9 | Linen, bread and beer, a shrine within reach |
| 4 | Courtyard house | 12 | Three kinds of food, a physician, a court of elders |
| 5 | Estate | 15 | Fine goods (jewellery or incense), a temple, a school of scribes |

Better homes hold more people on the same ground, raise ma'at and raise the settlement's standing (hamlet, village, town, city, royal city), which opens new buildings and is often a mission goal.

## 7. Work and labour

- There is one pool of workers. Every workplace asks for hands; the pool is shared out by five priorities the player can reorder; the order to begin with is **services**, **food**, **building**, **crafts**, **great works**. Every kind of work first gets half of what it asks, so that nothing stands wholly idle; the rest goes by priority. The fields may call on half the workers at most.
- Fields ask for labour only when there is something to do: sowing early in Peret, harvesting early in Shemu. In Akhet they ask for none.
- **Call-up for great works.** The player chooses: never, during Akhet only (the default, with no cost to ma'at), or all year (faster, but it lowers ma'at). People working on state projects are paid in rations of bread and beer; if the rations run out, work slows and ma'at falls.
- The labour panel shows, for today, who is working where and how many are free, in plain words.

This reflects current scholarship: the pyramids were built by Egyptians, a permanent skilled staff and rotating crews of conscripts in named gangs, fed by the state; Egyptologists reject the story that slaves built them (research document 5, section 2.2). Compulsory seasonal labour was a real burden, and the game shows it as one.

## 8. Goods and production

There is no money. Stores are held in common for the settlement; capacity comes from granaries (food) and storehouses (goods and heavy materials). A workplace works best when a store is within easy reach by road; a far-off workplace still works, more slowly. Room is always kept for the grain harvest: fish and every other food besides grain may each fill at most a quarter of the food stores, and a workplace whose product has no room rests and frees its workers.

**Food:** grain, fish, vegetables, meat, dates. **Rations:** bread and beer, baked and brewed from grain. **Materials:** reeds, mud bricks, wood, limestone, granite, copper. **Made goods:** pottery, flax, linen, papyrus, tools, jewellery. **From afar:** cedar, incense, gold.

| Chain | Steps |
|---|---|
| Bread and beer | Grain fields → granary → bakery and brewery → rations |
| Cloth | Flax fields → weaver → linen |
| Writing | Marsh → reed cutter → papyrus maker → scribes |
| Building | River mud → brickyard → mud bricks; quarry → limestone |
| Tools | Copper (expedition or trade) → coppersmith → tools, which speed quarrying, building and carpentry |
| Fine goods | Gold (Nubia) → goldsmith → jewellery |

Other workplaces: fishing wharf, garden, cattle pasture, date grove, hunters' camp (early missions), potter, woodcutter, carpenter, well, dock, ferry, market, storehouse, granary.

## 9. Ma'at

Ma'at is a score from 0 to 100 that moves slowly towards a target set by how the settlement is run.

| Raises ma'at | Lowers ma'at |
|---|---|
| Everyone fed, with reserves | Hunger; no reserves before the flood |
| Shrines and temples within reach; festivals held | Gods neglected |
| A court of elders within reach; rations paid in full | Labour called up outside Akhet; unpaid rations |
| A cemetery for the dead | No place of burial |
| Homes in good repair; better homes | Flood-damaged or abandoned homes; homeless people |
| Finished monuments | |

High ma'at brings newcomers and willing work. Low ma'at slows work, drives people away and, at worst, brings a stoppage: the workers put down their tools until rations and order return. The first strike known from written record happened in Egypt: the tomb workmen of Deir el-Medina stopped work in year 29 of Ramesses III, in the 1150s BC, when their rations were late (research documents 3 and 5).

## 10. Scribes and knowledge

- **Scribes** keep the records. Each scribes' office, supplied with papyrus, lets the settlement run a certain number of fields and workplaces well. Beyond that, stores leak and work slows a little.
- A **school of scribes** turns papyrus into knowledge points, spent on **discoveries**. Each mission offers only what its period knew.

Planned discoveries (about 16): basin irrigation (dikes and canals), the nilometer, record-keeping, the potter's wheel, brick moulds, copper tools, the ox-drawn plough, granary design, stone masonry, the sledge and wetted track, building ramps, plank boats, weights and measures, medicine, star calendar, the shaduf (a counterweighted water-lifting pole that appears in Egypt in the New Kingdom; its pictures are later than the last mission's date, so it is offered in free building only), bronze (the everyday metal only from the New Kingdom, so offered in the last mission and free building).

## 11. Great works

A mission's monument is built in stages on the map, and you see it rise. Each stage needs materials brought to the site and labour-days of work; the people working on it eat rations.

- Stone must be hauled from the quarry or the dock. Distance, roads and discoveries (sledge, ramps) change how fast.
- A finished monument lifts ma'at for good and usually completes the mission.
- Monuments planned: brick mastaba tomb, White Walls, step pyramid, true pyramid, sun temple with obelisk, great temple, rock-cut tomb, obelisk pair.

## 12. Trade and expeditions

- A **dock** brings river traders from named places (for example Abu, modern Aswan, for granite). You set standing orders: sell what is above a level you choose, buy up to an amount each year. Goods are valued in *deben*, a weight of metal used as a measure of value; no coins change hands.
- An **expedition office** sends state expeditions to Sinai (copper, turquoise), Nubia (gold), Byblos (cedar) or Punt (incense). You commit people, rations and time; they return with goods, or with less if under-provisioned.

## 13. Events and choices

- The yearly flood: forecast, arrival, peak and a report of what it reached.
- Requests: the Residence (the royal court) asks for grain or stone by a date; a neighbouring town asks for help in a famine.
- Short decision cards with two or three choices and visible consequences: a festival proposed, a boundary dispute after the flood, a trader's offer.
- Troubles: a poor flood, pests in the grain, a sandstorm, tomb robbers where no one keeps watch.

## 14. Missions

Each mission has a briefing (place, date, situation), three to five goals of different kinds, optional mastery goals, and an afterword. No mission is only "build N houses".

| # | Place and time | New in this mission | The main goal |
|---|---|---|---|
| 1 | A farming village in the north, c. 4500 BC | Homes, fishing, fields, the flood, storing grain (guided) | Bring the village through three floods, one of them poor, on what was stored |
| 2 | Nekhen (Hierakonpolis), c. 3500 BC | Crafts, beer, a shrine, trade by river | Become a town; raise the shrine of the falcon god |
| 3 | Inebu-hedj, the "White Walls" (Memphis), c. 3100 BC by tradition | Scribes, dikes and canals, the nilometer | Protect the new capital from the flood; build the White Walls |
| 4 | Saqqara, reign of Djoser, c. 2650 BC | Stone, staged monuments, rations, call-up | Build the step pyramid |
| 5 | Giza, reign of Khufu, c. 2570 BC | Stone by boat, copper tools, expeditions | Build the great pyramid; mastery goal for speed |
| 6 | Upper Egypt in the lean years, c. 2150 BC | A run of poor floods, famine relief | Keep the people fed and in balance for ten years |
| 7 | The lake country (Faiyum), reign of Senusret II, c. 1875 BC | Large-scale reclamation with canals | Bring a set area under crops; found the planned town of Hetep-Senusret |
| 8 | Waset (Thebes), reign of Hatshepsut, c. 1470 BC | Granite, obelisks, the voyage to Punt, a great temple | Raise the terraced temple and, while it is building, the obelisks |

After the campaign: **free building** on a generated valley with chosen size, flood temper and goals. Later missions under consideration: the Nubian forts, Akhetaten, Pi-Ramesses.

Difficulty: gentle, standard, hard. It changes flood spread, starting stores and the patience of the people, never the rules.

## 15. Interface

- **Top strip:** date and season ring with the river gauge; people and free workers; days of food; ma'at; speed buttons.
- **Bottom bar:** build categories that open a sheet of large tiles with name, cost and one line of purpose.
- **Placing:** the chosen building appears as a ghost in the middle of the screen. Drag the map or the ghost; colour and a short line of text say whether it can go there and why not. Confirm and cancel buttons sit under the thumb. Fields, roads, dikes and canals are painted by dragging, then confirmed. The last action can be undone.
- **Tap a building** for a card: what it does, how well it is working and the one thing that would help most.
- **Map lenses:** flood reach for a chosen height, fertility, water, reach of markets and services.
- **Alerts** are few, ranked, and take you to the place.
- Works in portrait and landscape; text never smaller than 14 sp; touch targets at least 48 dp; colour is never the only signal; motion can be reduced.

## 16. Look and sound

- **Look:** a painted map seen from above and slightly in front, in the flat colours and firm outlines of Egyptian wall painting: lapis and turquoise water, black silt, ochre and gypsum walls, red-brown desert. All art is drawn by the game's own code; there are no bought or copied images.
- **Sound:** soft generated music on plucked strings, flute and frame drum, with river, bird and work sounds. Ancient Egyptian melodies are not known; the music is an evocation and says so in the credits.

## 17. Fairness and privacy

- Free and open source (GPL-3.0-or-later for code, CC BY-SA 4.0 for art and text).
- No network access, no permissions, no trackers. Saves stay on the device and can be exported to a file.

## 18. The name

"Civilization" is also the name of a long-running commercial game series whose owner holds trade marks in the word for video games. This project is unrelated to that series. The risk and the owner's options are set out in `docs/research/genre/03-civilization-and-4x.md`; the title was chosen by the project owner and is kept.

## 19. What is in version 1.0

Eight missions and free building; about 34 building types, 21 goods, 16 discoveries, 8 great works; English text prepared for translation; automatic and manual saves with export; a guided first mission.
