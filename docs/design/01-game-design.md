# Civilization of the Nile: game design

Version 0.5, 24 December 2026. This is the working design. Where it states history, the research documents in `docs/research/` are the authority. Changes made after the research are listed in `docs/design/notes/designer-rulings.md`.

## 1. The game in one paragraph

You guide a settlement beside the Nile from a handful of reed huts to a city that raises a monument. The river sets the rhythm: every year it floods, renews the fields and threatens whatever was built too low. You place homes, fields, workshops and storehouses across the valley's bands of land, decide how the people's labour is shared between food and great works, keep enough grain to survive a poor flood, and keep the community in balance, which the Egyptians called *ma'at* (truth, order and right conduct). It is a single-player city-builder for Android phones, played offline, free, with no adverts, no purchases and no data collection.

## 2. Who it is for

- People who like city-builders and history and want a proper one on a phone, playable in short sittings.
- Play sessions of 5 to 20 minutes; a mission takes 20 to 50 minutes in total and can be left at any moment.
- No earlier knowledge of the genre or of Egypt is assumed.

## 3. Design pillars

1. **The river is the clock.** One game year has three seasons: *Akhet* (flood), *Peret* (growing) and *Shemu* (harvest). Each season changes what the land and the people can do.
2. **Land in bands.** From the river outward: water, the river bank (the highest ground of the plain, where the villages stand), the wide low basins behind it (the black land, flooded every year), marsh at the desert's foot, low desert (dry and safe, but far from water), high desert (stone and tombs). Where you build matters more than how much you build.
3. **People, not walkers.** Households look after themselves if what they need is within walking reach. There are no roaming service walkers to herd and no road-block puzzles.
4. **Labour follows the seasons.** Sowing and harvest need every hand. While the fields are under water, and again after the harvest, hands are free: the flood season is when the great works go up (it is thought that many farmers served on the king's works then), and the dry months after the harvest are when dikes and canals are dug.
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
| Akhet (flood) | 1 to 120 | Rises, stands, then falls | Under water; the flood leaves water in the soil and fresh silt on it. In the fourth month, as the land comes clear, the first grain is sown | Field hands are free for the great works; the dikes are watched |
| Peret (growing) | 121 to 240 | Low | Grain and flax are sown while the soil is damp; crops grow | Sowing needs many hands early on |
| Shemu (harvest) | 241 to 360 | Lowest | Harvest, then bare | Harvest needs the most hands of the year; afterwards dikes and canals are dug and mended |
| The five days | 361 to 365 | Starting to stir | Bare | The days between the years (the birthdays of gods, thought unlucky); the new year opens on day 1 |

The game's river rises for about 50 days, stands and falls, about 113 days in all. That is shortened: the real river began to rise in early June and reached its peak in early September.

At normal speed a day lasts 0.9 seconds, so a year takes about five and a half minutes. Speeds are pause, normal, fast (3 times) and very fast (8 times). The game slows itself to normal when something needs a decision; this can be switched off.

### The flood

- Each year the flood reaches a peak height measured in cubits (one royal cubit is about 52 cm). The game's average is 15 cubits, with most years between 13 and 17. How much the heights vary from year to year, and the way good and lean years come in runs, follow the long record of the Cairo nilometer; the average itself is the game's choice, set so that the scale of the Roman writer Pliny the Elder reads naturally: 12 cubits meant famine, 13 hunger, 14 gladness, 15 freedom from worry, 16 delight (research document 1).
- The names of the heights are Pliny's, used by the game as its own scale at every place and date. Pliny wrote some three thousand years after the first missions, and which gauge he meant is not known; the calendar panel says so.
- Every tile of land has a height. Water spreads from the river across any ground lower than the day's river level. This is a real spreading calculation, not a fixed zone: a dike blocks it, a canal carries it. The river's own banks are higher than the fields behind them, so the flood enters each basin through old flood channels that cut through the bank, and fills the basin from its low side, by the desert, upward towards the river.
- **Low flood** (13 cubits or less): the higher part of the basins stays dry, a quarter of them at 13 and two fifths at 12, and what is dry cannot be sown; the harvest is smaller.
- **Ordinary flood** (14 to 15): nearly all the basin land is watered; fields on the lower slope of the river bank stay dry unless a canal reaches them.
- **Full flood** (16): the water reaches the lower slope of the bank as well.
- **High flood** (17 or more): the water climbs the bank; from about 17.5 to 18.5 cubits it tops the crest, and mud-brick homes and stores there are damaged unless a dike protects them.
- A **nilometer** (a stepped gauge for reading the river) gives a forecast before the flood: at first a wide range, narrowing as the river rises. Better record-keeping narrows it sooner. The forecast is the game's own device: in history the readings were used to reckon the harvest and the tax.
- **Dikes** hold water out of an area. **Canals** carry flood water to land the river would not reach on its own: through the bank to gardens and fields beside the village, or into a basin that no channel feeds. Ancient canals carried flood water only; they did not run at low river. Both take many labour-days and are best dug in the dry months after the harvest. Digging them is village work and needs no discovery.

The river does not respond to prayers or to ma'at. The Egyptians believed it did; a history card says so.

## 5. The land

| Band | What it is | Good for | Risk |
|---|---|---|---|
| River | Open water | Fishing, boats, docks, ferries | None |
| River bank | The bank the river has built for itself: the highest ground of the plain | Homes, workshops, stores, gardens, date groves | Dry in all but the highest floods; a dike keeps those out |
| Basin (the black land) | Wide flats behind the bank, sloping gently down towards the desert | Grain and flax fields, pasture | Floods every ordinary year, lowest ground first |
| Flood channels | Old channels that cut through the bank and cross the basin | Let the flood in; reeds | Under water whenever the river is up |
| Back marsh | The lowest ground, in patches at the desert's foot | Reeds and papyrus, fowl, fishing | Floods every year; too wet for crops |
| Rises | Islands of higher soil inside the plain | Granaries and hamlets among the fields | Safe in every flood |
| Low desert | Dry sand above the plain | Cemeteries, great works, quarry camps, homes with a well | Needs wells; far from the river |
| High desert | Rock and cliffs | Quarries, rock tombs, mines | Nothing grows; long hauls |

This is the real shape of the valley, and it is the opposite of what most people expect: the safest ground is beside the river. A field has no fertility to use up: one crop a year did not exhaust land the flood covered. What a field needs is water. In a land without rain a crop lives on the moisture the flood leaves in the soil, so ground the water did not reach cannot be sown that year, and ground it covered only briefly bears less.

## 6. People, homes and needs

- Homes are placed as 2 by 2 plots. People arrive (by river, in the missions that have boats) when there is room, food in store and reasonable ma'at. They leave when hungry or homeless.
- About half of the people are available as workers.
- A household draws its food from the settlement's stores if a working granary, the town centre or a **market** is within walking reach, and eats the foods in store in proportion to how much of each there is. Household goods, and the second and third kinds of food that better homes ask for, come through a market. It needs water within reach: the river, a well, a canal while it carries water, or the flood itself while it stands.
- When a home's needs for the next rank have been met for 20 days it improves itself; if the needs of its present rank fail for 30 days it declines.

| Rank | Home | Holds | Needs, in addition to the rank below |
|---|---|---|---|
| 1 | Reed hut | 5 | Water, any food |
| 2 | Mud-brick house | 7 | Mud bricks to build, pottery, two kinds of food |
| 3 | Town house | 9 | Linen, bread and beer, a shrine within reach |
| 4 | Courtyard house | 12 | Three kinds of food, a physician, a local court |
| 5 | Estate | 16 | Fine goods (jewellery or incense), a temple, a school of scribes |

Better homes hold more people on the same ground, raise ma'at and raise the settlement's standing (hamlet, village, town, city, royal city), which opens new buildings and is often a mission goal.

The ladder is the game's own simplification, and the history notes say so: in Egypt a household's standing came from office and the king's favour, not from the goods it was supplied with, and the largest houses of a planned town were many times the size of the smallest (research document 6).

## 7. Work and labour

- There is one pool of workers. Every workplace asks for hands; the pool is shared out by five priorities the player can reorder; the order to begin with is **services**, **food**, **building**, **crafts**, **great works**. Every kind of work first gets half of what it asks, so that nothing stands wholly idle; the rest goes by priority. The fields may call on half the workers at most.
- Fields ask for labour only when there is something to do: sowing from the fourth month of Akhet (grain) and the first of Peret (flax) until the soil is dry, harvesting in Shemu. While the flood stands they ask for none.
- **Call-up for great works.** The player chooses: never, during Akhet only (the default), or all year (faster, but it lowers ma'at). The duty always has a cost: people working on state projects are paid in rations of bread and beer, the labour panel says how many rations the call-up eats each day, and if the rations run out, work slows and ma'at falls.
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
| A local court within reach; rations paid in full | Labour called up outside Akhet; unpaid rations |
| A cemetery for the dead | No place of burial |
| Homes in good repair; better homes | Flood-damaged or abandoned homes; homeless people |
| Finished monuments | |

High ma'at brings newcomers and willing work. Low ma'at slows work, drives people away and, at worst, brings a stoppage: the workers put down their tools until rations and order return. The first strike known from written record happened in Egypt: the tomb workmen of Deir el-Medina stopped work in year 29 of Ramesses III, in the 1150s BC, when their rations were late (research documents 3 and 5).

## 10. Scribes and knowledge

- **Scribes** keep the records. Each scribes' office, supplied with papyrus, lets the settlement run a certain number of fields and workplaces well. Beyond that, stores leak and work slows a little.
- A **school of scribes** turns papyrus into knowledge points, spent on **discoveries**. Each mission offers only what its period knew.

Planned discoveries (16): the nilometer, record-keeping, the potter's wheel, brick moulds, copper tools, the ox-drawn plough, granary design, stone masonry, the sledge and wetted track, building ramps, plank boats, weights and measures, medicine, star calendar, the shaduf (a counterweighted water-lifting pole that appears in Egypt in the New Kingdom; its pictures are later than the last mission's date, so it is offered in free building only), bronze (the everyday metal only from the New Kingdom, so offered in the last mission and free building). Dikes and canals are not a discovery: basin irrigation was village work, older than the kings. No discovery is given a date in its note, because the research found no first dates for the potter's wheel, the plough or plank boats; each mission simply offers what suits it. A scribes' office is allowed from mission 3, when writing meant labels, seals and the names of years; the school of scribes appears in mission 7.

## 11. Great works

A mission's monument is built in stages on the map, and you see it rise. Each stage needs materials brought to the site and labour-days of work; the people working on it eat rations.

- Stone must be hauled from the quarry or the dock. Distance, roads and discoveries (sledge, ramps) change how fast.
- A finished monument lifts ma'at for good and usually completes the mission.
- Monuments planned: brick mastaba tomb, White Walls, step pyramid, true pyramid, sun temple with obelisk, great temple, rock-cut tomb, obelisk pair.

## 12. Trade and expeditions

- A **dock** brings boats from named places with everyday goods. You set standing orders: send away what is above a level you choose, take in up to an amount each year. No coins change hands. The game reckons every good against grain and says "worth 12 measures of grain"; it does not show the word *deben* (a weight used to reckon prices in New Kingdom records, not known for every period).
- Stone, metal and rare goods came by the king's own expeditions, not from a market. An **expedition office** sends expeditions to Abu (Elephantine, the island beside modern Aswan) for granite, to Sinai (copper, turquoise), Nubia (gold), Byblos (cedar) or Punt (incense). You commit people, rations and time; they return with goods, or with less if under-provisioned.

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
| 2 | Nekhen (Hierakonpolis), c. 3500 BC | Crafts, beer, a shrine, dikes and canals, trade by river | Become a town; raise the town's great shrine |
| 3 | The "White Walls" (Inebu-hedj, later Memphis), c. 3100 BC | Scribes, the nilometer, copper tools | Protect the new capital from the flood; build the White Walls |
| 4 | Saqqara, reign of Djoser, c. 2650 BC | Stone, staged monuments, rations, call-up | Build the step pyramid |
| 5 | Giza, reign of Khufu, c. 2570 BC | Stone by boat, granite by expedition | Build the great pyramid; mastery goal for speed |
| 6 | Upper Egypt in the lean years, c. 2150 BC | The kingdom has come apart; the game sets a run of poor floods as the test (whether poor floods were a cause is argued) | Keep the people fed and in balance for ten years |
| 7 | The lake country (Faiyum), reign of Senusret II, c. 1875 BC | Large-scale reclamation with canals, the school of scribes | Bring a set area under crops; found the planned town of Hetep-Senusret |
| 8 | Waset (Thebes), reign of Hatshepsut, c. 1470 BC | Obelisks, the voyage to Punt, a great temple, bronze | Raise the terraced temple and, while it is building, the obelisks |

Mission 3's founding by Menes is tradition; its date is the modern estimate for the start of the First Dynasty, and the early city has not been found. Scenes of barter are first carved in tombs of the Old Kingdom, so the market is a guess before then: mission 1 has none, and the history cards of missions 2 and 3 say so. Mission 1 also has no boats and no cemetery. The research is divided on whether a game like this should be one lasting town or a tour of places; this game keeps eight places, each of a different age, and offers the lasting town as free building.

After the campaign: **free building** on a generated valley with chosen size, flood temper and goals. Later missions under consideration: the Nubian forts, Akhetaten, Pi-Ramesses.

Difficulty: gentle, standard, hard. It changes flood spread, starting stores and the patience of the people, never the rules.

## 15. Interface

- **Top strip:** date and season ring with the river gauge; people and free workers; days of food; ma'at; speed buttons.
- **Bottom bar:** build categories that open a sheet of large tiles with name, cost and one line of purpose.
- **Placing:** the chosen building appears as a ghost in the middle of the screen. Drag the map or the ghost; colour and a short line of text say whether it can go there and why not. Confirm and cancel buttons sit under the thumb. Fields, roads, dikes and canals are painted by dragging, then confirmed. The last action can be undone.
- **Tap a building** for a card: what it does, how well it is working and the one thing that would help most.
- **Map lenses:** flood reach for a chosen height, water, reach of markets and services. Three and no more.
- **Alerts** are few, ranked, and take you to the place.
- Works in portrait and landscape; text never smaller than 14 sp; touch targets at least 48 dp; colour is never the only signal; motion can be reduced.

## 16. Look and sound

- **Look:** a painted map seen from above and slightly in front, in the flat colours and firm outlines of Egyptian wall painting: lapis and turquoise water, black silt, ochre and gypsum walls, red-brown desert. All art is drawn by the game's own code; there are no bought or copied images.
- **Sound:** soft generated music on plucked strings, flute and frame drum, with river, bird and work sounds. Ancient Egyptian melodies are not known; the music is an evocation and says so in the credits.

## 17. Fairness and privacy

- Free and open source (GPL-3.0-or-later for code, CC BY-SA 4.0 for art and text).
- No network access, no permissions, no trackers. Saves stay on the device and can be exported to a file.

## 18. The name

"Civilization" is also the name of a long-running commercial game series whose owner holds trade marks in the word for video games. This project is unrelated to that series. The risk and the owner's options are set out in `docs/research/genre/03-civilization-and-4x.md`; the title was chosen by the project owner and is kept, with safeguards: the name is always written in full and never shortened; nothing imitates another game's logo or lettering; the About screen and the project page say that the game has no connection with any other game or publisher; and the project is ready to change the name if asked.

## 19. What is in version 1.0

Eight missions and free building; about 34 building types, 21 goods, 16 discoveries, 8 great works; English text prepared for translation; automatic and manual saves with export; a guided first mission.
